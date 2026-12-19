import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  Loader2,
  ShieldCheck,
  Sparkles,
  Sprout,
  Upload,
  X,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import { formatFileSize, ROLE_META } from '../data/mockData';
import type { GoalType, SampleCVOption, TimeBand } from '../types/api';

export interface OnboardingErrorState {
  status: number;
  errorCode?: string;
  message: string;
}

interface OnboardingFlowProps {
  samples: SampleCVOption[];
  isSubmitting: boolean;
  error: OnboardingErrorState | null;
  onClearError: () => void;
  onSubmit: (params: {
    file: File | null;
    sample_id: string | null;
    goal: GoalType;
    hours_per_week: TimeBand;
  }) => Promise<void>;
}

const MAX_PDF_BYTES = 5 * 1024 * 1024;

const LOADING_STEPS = [
  'Đang đọc nội dung CV...',
  'Đang phân tích kỹ năng & xác thực liên kết...',
  'Đang tìm Phi thuyền & Nhiệm vụ phù hợp...',
] as const;

export function OnboardingFlow({
  samples,
  isSubmitting,
  error,
  onClearError,
  onSubmit,
}: OnboardingFlowProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [goal, setGoal] = useState<GoalType>('try_hard');
  const [hoursPerWeek, setHoursPerWeek] = useState<TimeBand>('5_10');
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [showColdStartNote, setShowColdStartNote] = useState(false);

  useEffect(() => {
    if (!isSubmitting) {
      setStepIndex(0);
      setShowColdStartNote(false);
      return;
    }

    const stepTimer = window.setInterval(() => {
      setStepIndex((prev) => (prev < LOADING_STEPS.length - 1 ? prev + 1 : prev));
    }, 1300);

    const coldStartTimer = window.setTimeout(() => {
      setShowColdStartNote(true);
    }, 5000);

    return () => {
      window.clearInterval(stepTimer);
      window.clearTimeout(coldStartTimer);
    };
  }, [isSubmitting]);

  const acceptFile = (file: File | null) => {
    setLocalError(null);
    onClearError();
    if (!file) return;

    const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
    if (!isPdf) {
      setLocalError('Chỉ hỗ trợ tệp PDF (.pdf).');
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setLocalError('Tệp PDF vượt quá 5MB.');
      return;
    }

    setSelectedFile(file);
    setSelectedSampleId(null);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    acceptFile(e.target.files?.[0] ?? null);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    acceptFile(e.dataTransfer.files?.[0] ?? null);
  };

  const handleSelectSample = (sampleId: string) => {
    setLocalError(null);
    onClearError();
    setSelectedSampleId(sampleId);
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!selectedFile && !selectedSampleId) {
      setLocalError('Vui lòng tải CV PDF hoặc chọn 1 CV mẫu.');
      return;
    }
    await onSubmit({
      file: selectedFile,
      sample_id: selectedSampleId,
      goal,
      hours_per_week: hoursPerWeek,
    });
  };

  const canSubmit = Boolean((selectedFile || selectedSampleId) && !isSubmitting);

  return (
    <div>
      <section className="page-opener">
        <div className="container">
          <span className="eyebrow" style={{ marginBottom: '8px' }}>
            <span className="eyebrow__dot" />
            Bước 01 · Nạp CV
          </span>
          <h1 className="display-page">
            Tạo <span className="text-coral">Astronaut Pass</span>
          </h1>
        </div>
      </section>

      <section className="flow-workspace">
        <div className="container">
          <form onSubmit={handleSubmit}>
            <div className="onboarding-grid">
              {/* Left Panel: Spacious PDF Dropzone + Compact 1-Click Samples */}
              <div className="surface-card panel">
                <div className="card-top-row" style={{ alignItems: 'center' }}>
                  <h2 className="heading-card">Tải CV PDF</h2>
                  <span className="badge badge--neutral mono">PDF ≤ 5MB</span>
                </div>

                {/* Spacious Dropzone */}
                <div
                  className={`dropzone ${isDragging ? 'dropzone--drag' : ''} ${
                    selectedFile ? 'dropzone--filled' : ''
                  }`}
                  role="button"
                  tabIndex={0}
                  onClick={() => !isSubmitting && fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !isSubmitting) {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    className="sr-only"
                    disabled={isSubmitting}
                    onChange={handleFileChange}
                  />

                  <div className="dropzone__icon" aria-hidden="true">
                    {selectedFile ? (
                      <FileText size={22} style={{ color: 'var(--emerald)' }} />
                    ) : (
                      <Upload size={22} />
                    )}
                  </div>

                  {selectedFile ? (
                    <>
                      <div className="dropzone__title">{selectedFile.name}</div>
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '12.5px',
                          color: 'var(--emerald)',
                        }}
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>{formatFileSize(selectedFile.size)} · Đã sẵn sàng</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        style={{ marginTop: '4px' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                      >
                        <X size={13} aria-hidden="true" />
                        Đổi tệp
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="dropzone__title">Kéo thả CV PDF hoặc bấm để chọn</div>
                      <div className="dropzone__hint">Hỗ trợ tiếng Việt &amp; tiếng Anh</div>
                    </>
                  )}
                </div>

                {/* Compact 1-Click Sample Buttons */}
                <div className="sample-divider">Hoặc dùng CV mẫu</div>

                <div className="sample-pills">
                  {samples.map((sample) => {
                    const isSelected = selectedSampleId === sample.sample_id;
                    const shortName = sample.label.split('—')[0].trim();
                    return (
                      <button
                        key={sample.sample_id}
                        type="button"
                        disabled={isSubmitting}
                        className="sample-pill"
                        aria-pressed={isSelected}
                        title={`${sample.label} — ${sample.short_bio}`}
                        onClick={() => handleSelectSample(sample.sample_id)}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                          <span className={`role-pill ${ROLE_META[sample.role].toneClass}`}>
                            {sample.role}
                          </span>
                          <span className="sample-pill__name">{shortName}</span>
                        </div>
                        {isSelected && (
                          <CheckCircle2
                            size={15}
                            style={{ color: 'var(--coral)', flexShrink: 0 }}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Panel: Clean Pill Toggles + Primary CTA */}
              <div className="surface-card panel">
                <h2 className="heading-card">Mục tiêu &amp; Thời gian</h2>

                {/* Goal Pill Toggles */}
                <div className="field">
                  <span className="field__label">Mục tiêu</span>
                  <div className="pill-group" role="group" aria-label="Chọn mục tiêu">
                    <button
                      type="button"
                      className="chip"
                      disabled={isSubmitting}
                      aria-pressed={goal === 'try_hard'}
                      onClick={() => setGoal('try_hard')}
                    >
                      <Flame size={13} aria-hidden="true" />
                      Try-hard
                    </button>
                    <button
                      type="button"
                      className="chip"
                      disabled={isSubmitting}
                      aria-pressed={goal === 'explore'}
                      onClick={() => setGoal('explore')}
                    >
                      <Sprout size={13} aria-hidden="true" />
                      Trải nghiệm
                    </button>
                  </div>
                </div>

                {/* Time Pill Toggles */}
                <div className="field">
                  <span className="field__label">Quỹ thời gian / tuần</span>
                  <div className="pill-group" role="group" aria-label="Chọn quỹ thời gian">
                    {(
                      [
                        { value: 'lt5', label: '< 5h/tuần' },
                        { value: '5_10', label: '5–10h/tuần' },
                        { value: 'gt10', label: '> 10h/tuần' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className="chip"
                        disabled={isSubmitting}
                        aria-pressed={hoursPerWeek === opt.value}
                        onClick={() => setHoursPerWeek(opt.value)}
                      >
                        <Clock size={12} aria-hidden="true" />
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Errors */}
                {(localError || error) && (
                  <div className="error-box" role="alert">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                      <AlertTriangle size={15} aria-hidden="true" />
                      <span>
                        {error?.errorCode === 'RATE_LIMIT_EXCEEDED'
                          ? 'Đã chạm giới hạn lượt phân tích'
                          : 'Không thể xử lý CV'}
                      </span>
                    </div>
                    <p style={{ fontSize: '12.5px', lineHeight: 1.45 }}>
                      {localError || error?.message}
                    </p>
                    {error?.errorCode === 'RATE_LIMIT_EXCEEDED' && samples.length > 0 && (
                      <button
                        type="button"
                        className="btn btn--white btn--sm"
                        style={{ width: 'fit-content' }}
                        onClick={() => handleSelectSample(samples[0].sample_id)}
                      >
                        <Sparkles size={13} aria-hidden="true" />
                        Dùng CV mẫu
                      </button>
                    )}
                  </div>
                )}

                {/* Compact Progress Loader */}
                {isSubmitting && (
                  <div className="loader-box" role="status" aria-live="polite">
                    {LOADING_STEPS.map((label, idx) => {
                      const isDone = idx < stepIndex;
                      const isActive = idx === stepIndex;
                      return (
                        <div
                          key={label}
                          className={`loader-step ${
                            isDone ? 'loader-step--done' : isActive ? 'loader-step--active' : ''
                          }`}
                        >
                          {isDone ? (
                            <CheckCircle2 size={14} aria-hidden="true" />
                          ) : isActive ? (
                            <Loader2 size={14} className="spin text-coral" aria-hidden="true" />
                          ) : (
                            <span
                              style={{
                                width: '6px',
                                height: '6px',
                                borderRadius: '999px',
                                backgroundColor: 'var(--border-hover)',
                                marginInline: '4px',
                              }}
                            />
                          )}
                          <span>{label}</span>
                        </div>
                      );
                    })}
                    {showColdStartNote && (
                      <div className="cold-start-note">
                        Máy chủ đang khởi động lại, vui lòng chờ thêm vài giây...
                      </div>
                    )}
                  </div>
                )}

                {/* Primary Action */}
                <button
                  type="submit"
                  className="btn btn--primary btn--lg"
                  style={{ width: '100%', marginTop: 'auto' }}
                  disabled={!canSubmit}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={17} className="spin" aria-hidden="true" />
                      Đang tạo Pass...
                    </>
                  ) : (
                    <>
                      Tạo Astronaut Pass
                      <ArrowRight size={17} aria-hidden="true" />
                    </>
                  )}
                </button>

                {/* Single Subtle 1-Line Privacy Note */}
                <div className="privacy-line">
                  <ShieldCheck size={14} style={{ color: 'var(--emerald)', flexShrink: 0 }} />
                  <span>Email cá nhân &amp; số điện thoại được tự động ẩn trước khi xử lý.</span>
                </div>
              </div>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
