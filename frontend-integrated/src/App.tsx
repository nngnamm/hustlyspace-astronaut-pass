import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ApiError,
  getAstronaut,
  getHealth,
  getPeerReviews,
  getSamples,
  joinCrew,
  onboardAstronaut,
  recalculateMatch,
  submitPeerReview,
} from './api/client';
import { AstronautPassFlow } from './components/AstronautPassFlow';
import { CosmosBackdrop } from './components/CosmosBackdrop';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LandingView } from './components/LandingView';
import { OnboardingFlow, type OnboardingErrorState } from './components/OnboardingFlow';
import { OrganizerView } from './components/OrganizerView';
import { PeerReviewFlow } from './components/PeerReviewFlow';
import { SmartMatchFlow } from './components/SmartMatchFlow';
import {
  FALLBACK_SAMPLES,
  type FlowId,
  offlineGetReviews,
  offlineJoinCrew,
  offlineOnboard,
  offlineRecalculate,
  offlineSubmitPeerReview,
} from './data/mockData';
import { useRevealOnScroll } from './hooks/useRevealOnScroll';
import type {
  GoalType,
  HealthResponse,
  OnboardResponse,
  PeerReviewItem,
  PeerReviewRequest,
  RoleType,
  SampleCVOption,
  TimeBand,
} from './types/api';

const SESSION_KEY = 'hustlyspace_integrated_astronaut_id';

export function App() {
  const [activeFlow, setActiveFlow] = useState<FlowId>('landing');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [isOfflineMock, setIsOfflineMock] = useState(false);
  const [samples, setSamples] = useState<SampleCVOption[]>(FALLBACK_SAMPLES);

  const [sessionData, setSessionData] = useState<OnboardResponse | null>(null);
  const [isOnboarding, setIsOnboarding] = useState(false);
  const [onboardingError, setOnboardingError] = useState<OnboardingErrorState | null>(null);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<string | null>(null);

  const [isRecalculating, setIsRecalculating] = useState(false);
  const [joiningCrewId, setJoiningCrewId] = useState<string | null>(null);

  const [reviewHistory, setReviewHistory] = useState<PeerReviewItem[]>([]);
  const [privacyPolicyNote, setPrivacyPolicyNote] = useState<string | null>(null);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useRevealOnScroll(activeFlow);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3600);
  }, []);

  const navigateTo = useCallback((flow: FlowId) => {
    setActiveFlow(flow);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleResetSession = useCallback(() => {
    window.sessionStorage.removeItem(SESSION_KEY);
    setSessionData(null);
    setReviewHistory([]);
    setOnboardingError(null);
    setSessionExpiredNotice(null);
    navigateTo('onboarding');
  }, [navigateTo]);

  // Bootstrap health, sample CVs, and saved astronaut session
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const [healthRes, sampleRes] = await Promise.all([getHealth(), getSamples()]);
        if (cancelled) return;
        setHealth(healthRes);
        setIsOfflineMock(false);
        if (sampleRes.length > 0) {
          setSamples(sampleRes);
        }

        const savedId = window.sessionStorage.getItem(SESSION_KEY);
        if (savedId && !savedId.startsWith('offline-')) {
          try {
            const restored = await getAstronaut(savedId);
            if (!cancelled) {
              setSessionData(restored);
            }
          } catch (restoreErr) {
            if (!cancelled && restoreErr instanceof ApiError && restoreErr.status === 404) {
              window.sessionStorage.removeItem(SESSION_KEY);
              setSessionExpiredNotice(restoreErr.message);
            }
          }
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.isNetworkError) {
          setIsOfflineMock(true);
          setSamples(FALLBACK_SAMPLES);
        }
      }
    }

    void bootstrap();

    return () => {
      cancelled = true;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleOnboardSubmit = useCallback(
    async (params: {
      file: File | null;
      sample_id: string | null;
      goal: GoalType;
      hours_per_week: TimeBand;
    }) => {
      setIsOnboarding(true);
      setOnboardingError(null);
      setSessionExpiredNotice(null);

      try {
        const response = await onboardAstronaut(params);
        setSessionData(response);
        setReviewHistory([]);
        setIsOfflineMock(false);
        window.sessionStorage.setItem(SESSION_KEY, response.astronaut_pass.astronaut_id);
        showToast('Đã khởi tạo Astronaut Pass & quét Radar thành công!');
        navigateTo('pass');
      } catch (err) {
        if (err instanceof ApiError && err.isNetworkError) {
          setIsOfflineMock(true);
          const fallbackRes = offlineOnboard(params);
          setSessionData(fallbackRes);
          setReviewHistory([]);
          showToast('Máy chủ không phản hồi — đã bật Chế độ Offline Mock');
          navigateTo('pass');
        } else if (err instanceof ApiError) {
          setOnboardingError({
            status: err.status,
            errorCode: err.errorCode,
            message: err.message,
          });
        } else {
          setOnboardingError({
            status: 500,
            message: 'Có lỗi không mong muốn xảy ra khi phân tích CV.',
          });
        }
      } finally {
        setIsOnboarding(false);
      }
    },
    [navigateTo, showToast]
  );

  const handleRecalculate = useCallback(
    async (changes: { goal: GoalType; hours_per_week: TimeBand; primary_role: RoleType }) => {
      if (!sessionData) return;
      setIsRecalculating(true);
      const payload = {
        astronaut_id: sessionData.astronaut_pass.astronaut_id,
        goal: changes.goal,
        hours_per_week: changes.hours_per_week,
        primary_role: changes.primary_role,
      };

      try {
        const updated = isOfflineMock
          ? offlineRecalculate(payload)
          : await recalculateMatch(payload);
        setSessionData(updated);
        setSessionExpiredNotice(null);
        showToast('Đã cập nhật Radar · 0 token AI');
      } catch (err) {
        if (err instanceof ApiError && err.isNetworkError) {
          setIsOfflineMock(true);
          setSessionData(offlineRecalculate(payload));
          showToast('Đã cập nhật Radar (Offline Mock · 0 token AI)');
        } else if (
          err instanceof ApiError &&
          (err.status === 404 || err.errorCode === 'ASTRONAUT_SESSION_NOT_FOUND')
        ) {
          window.sessionStorage.removeItem(SESSION_KEY);
          setSessionExpiredNotice(err.message);
        } else if (err instanceof Error) {
          showToast(err.message);
        }
      } finally {
        setIsRecalculating(false);
      }
    },
    [isOfflineMock, sessionData, showToast]
  );

  const handleJoinCrew = useCallback(
    async (crewId: string) => {
      if (!sessionData) return;
      setJoiningCrewId(crewId);
      const astronautId = sessionData.astronaut_pass.astronaut_id;

      try {
        const res = isOfflineMock
          ? offlineJoinCrew(crewId, astronautId)
          : await joinCrew(crewId, astronautId);
        setSessionData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            top_crews: prev.top_crews.map((c) => (c.crew_id === crewId ? res.crew : c)),
          };
        });
        showToast(res.message);
      } catch (err) {
        if (err instanceof ApiError && err.isNetworkError) {
          setIsOfflineMock(true);
          const fallbackRes = offlineJoinCrew(crewId, astronautId);
          setSessionData((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              top_crews: prev.top_crews.map((c) => (c.crew_id === crewId ? fallbackRes.crew : c)),
            };
          });
          showToast(fallbackRes.message);
        } else if (
          err instanceof ApiError &&
          (err.status === 404 || err.errorCode === 'ASTRONAUT_SESSION_NOT_FOUND')
        ) {
          window.sessionStorage.removeItem(SESSION_KEY);
          setSessionExpiredNotice(err.message);
        } else if (err instanceof Error) {
          showToast(err.message);
        }
      } finally {
        setJoiningCrewId(null);
      }
    },
    [isOfflineMock, sessionData, showToast]
  );

  const handleLoadReviews = useCallback(
    async (astronautId: string) => {
      setReviewError(null);
      try {
        const res = isOfflineMock
          ? offlineGetReviews(astronautId)
          : await getPeerReviews(astronautId);
        setReviewHistory(res.review_history);
        setPrivacyPolicyNote(res.privacy_policy_note);
      } catch (err) {
        if (err instanceof ApiError && err.isNetworkError) {
          setIsOfflineMock(true);
          try {
            const fallbackRes = offlineGetReviews(astronautId);
            setReviewHistory(fallbackRes.review_history);
            setPrivacyPolicyNote(fallbackRes.privacy_policy_note);
          } catch {
            setReviewHistory([]);
          }
        } else if (
          err instanceof ApiError &&
          (err.status === 404 || err.errorCode === 'ASTRONAUT_SESSION_NOT_FOUND')
        ) {
          setSessionExpiredNotice(err.message);
        }
      }
    },
    [isOfflineMock]
  );

  const handleSubmitReview = useCallback(
    async (payload: PeerReviewRequest) => {
      setIsSubmittingReview(true);
      setReviewError(null);
      try {
        const res = isOfflineMock
          ? offlineSubmitPeerReview(payload)
          : await submitPeerReview(payload);
        setReviewHistory(res.review_history);
        setPrivacyPolicyNote(res.privacy_policy_note);
        setSessionData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            astronaut_pass: {
              ...prev.astronaut_pass,
              trust: res.updated_trust,
            },
            top_crews: res.updated_top_crews,
          };
        });
        showToast(
          `Đã cập nhật Uy tín Bayes: ${res.updated_trust.effective_rating.toFixed(1)}★ (${res.updated_trust.badge_label})`
        );
      } catch (err) {
        if (err instanceof ApiError && err.isNetworkError) {
          setIsOfflineMock(true);
          const fallbackRes = offlineSubmitPeerReview(payload);
          setReviewHistory(fallbackRes.review_history);
          setPrivacyPolicyNote(fallbackRes.privacy_policy_note);
          setSessionData((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              astronaut_pass: {
                ...prev.astronaut_pass,
                trust: fallbackRes.updated_trust,
              },
              top_crews: fallbackRes.updated_top_crews,
            };
          });
          showToast('Đã cập nhật Uy tín Bayes (Offline Mock)');
        } else if (
          err instanceof ApiError &&
          (err.status === 404 || err.errorCode === 'ASTRONAUT_SESSION_NOT_FOUND')
        ) {
          window.sessionStorage.removeItem(SESSION_KEY);
          setSessionExpiredNotice(err.message);
          setReviewError(err.message);
        } else if (err instanceof Error) {
          setReviewError(err.message);
        }
      } finally {
        setIsSubmittingReview(false);
      }
    },
    [isOfflineMock, showToast]
  );

  const activateOfflineMock = useCallback(() => {
    setIsOfflineMock(true);
  }, []);

  return (
    <div className="app-shell">
      <div className="scroll-progress" aria-hidden="true" />
      <CosmosBackdrop />

      <div className="app-content">
        <Header
          activeFlow={activeFlow}
          onNavigate={navigateTo}
          astronaut={sessionData?.astronaut_pass ?? null}
          health={health}
          isOfflineMock={isOfflineMock}
          onResetSession={handleResetSession}
        />

        {sessionExpiredNotice && (
          <div className="container">
            <div className="session-alert" role="alert">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <AlertTriangle size={18} style={{ color: 'var(--amber)', flexShrink: 0 }} />
                <span>{sessionExpiredNotice}</span>
              </div>
              <button
                type="button"
                className="btn btn--white btn--sm"
                onClick={handleResetSession}
              >
                <RotateCcw size={13} aria-hidden="true" />
                Khởi tạo lại Phi hành gia
              </button>
            </div>
          </div>
        )}

        <main className="app-main">
          <div key={activeFlow} className="flow-stage-enter">
            {activeFlow === 'landing' && (
              <LandingView
                astronaut={sessionData?.astronaut_pass ?? null}
                health={health}
                isOfflineMock={isOfflineMock}
                onNavigate={navigateTo}
              />
            )}

            {activeFlow === 'onboarding' && (
              <OnboardingFlow
                samples={samples}
                isSubmitting={isOnboarding}
                error={onboardingError}
                onClearError={() => setOnboardingError(null)}
                onSubmit={handleOnboardSubmit}
              />
            )}

            {activeFlow === 'pass' && (
              <AstronautPassFlow
                astronaut={sessionData?.astronaut_pass ?? null}
                isRecalculating={isRecalculating}
                onRecalculate={handleRecalculate}
                onNavigate={navigateTo}
              />
            )}

            {activeFlow === 'match' && (
              <SmartMatchFlow
                sessionData={sessionData}
                isRecalculating={isRecalculating}
                joiningCrewId={joiningCrewId}
                onRecalculate={handleRecalculate}
                onJoinCrew={handleJoinCrew}
                onNavigate={navigateTo}
              />
            )}

            {activeFlow === 'review' && (
              <PeerReviewFlow
                astronaut={sessionData?.astronaut_pass ?? null}
                reviewHistory={reviewHistory}
                privacyPolicyNote={privacyPolicyNote}
                isSubmitting={isSubmittingReview}
                errorMessage={reviewError}
                onLoadHistory={handleLoadReviews}
                onSubmitReview={handleSubmitReview}
                onNavigate={navigateTo}
              />
            )}

            {activeFlow === 'organizer' && (
              <OrganizerView onOfflineActivated={activateOfflineMock} onNavigate={navigateTo} />
            )}
          </div>
        </main>

        <Footer onNavigate={navigateTo} />
      </div>

      {toastMessage && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={15} aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default App;
