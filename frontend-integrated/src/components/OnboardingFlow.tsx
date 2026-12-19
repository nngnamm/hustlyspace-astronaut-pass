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

const TELEMETRY_STEPS = [
  '1. Quét cấu trúc PDF 2 cột & kiểm tra HTTP link GitHub...',
  '2. Gemini AI bóc tách kỹ năng có trích dẫn nguyên văn...',
  '3. Tính toán ghép bù trừ ghế trống & điểm uy tín Bayes...',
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
      setStepIndex((prev) => (prev < TELEMETRY_STEPS.length - 1 ? prev + 1 : prev));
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
      setLocalError('Chỉ hỗ trợ định dạng PDF (.pdf). Vui lòng chọn lại tệp CV hợp lệ.');
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setLocalError('Tệp PDF vượt quá giới hạn 5MB. Vui lòng nén nhẹ hoặc chọn CV khác.');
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
      setLocalError('Vui lòng tải lên tệp CV PDF hoặc chọn 1 trong 3 CV mẫu phía dưới.');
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
          <span className="eyebrow" style={{ marginBottom: '10px' }}>
            <span className="eyebrow__dot" />
            Bước 01 · 1-Click AI Onboarding
          </span>
          <div className="page-opener__grid">
            <h1 className="display-page">
              Thay thế form 12 bước bằng <span className="text-coral">1 lần tải CV</span>
            </h1>
            <p className="page-opener__lede">
              Tải CV PDF (hỗ trợ cả CV 2 cột Canva &amp; bản ảnh scan) hoặc chọn nhanh CV mẫu — AI
              bóc tách kỹ năng có trích dẫn, xác thực link GitHub và ghép ngay Phi thuyền phù hợp.
            </p>
          </div>
        </div>
      </section>

      <section className="flow-workspace">
        <div className="container">
          <form onSubmit={handleSubmit}>
            <div className="onboarding-grid">
              {/* Left Panel: PDF Upload + 1-Click Samples */}
              <div className="surface-card panel">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                  }}
                >
                  <div>
                    <h2 className="heading-card">1. Tải CV PDF của bạn</h2>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                      Tự động ẩn số điện thoại PII trước khi phân tích
                    </p>
                  </div>
                  <span className="badge badge--neutral mono">PDF ≤ 5MB</span>
                </div>

                {/* Dropzone */}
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
                          gap: '8px',
                          fontSize: '12.5px',
                          color: 'var(--emerald)',
                        }}
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>
                          {formatFileSize(selectedFile.size)} · Sẵn sàng trích xuất &amp; xác thực
                          link
                        </span>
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
                        Chọn tệp khác
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="dropzone__title">
                        Kéo thả tệp CV PDF vào đây hoặc bấm để chọn tệp
                      </div>
                      <div className="dropzone__hint">
                        Hỗ trợ CV tiếng Việt &amp; tiếng Anh · Bố cục 2 cột Canva/Figma · PDF scan
                        ảnh
                      </div>
                    </>
                  )}
                </div>

                {/* Divider */}
                <div className="sample-divider">
                  Trải nghiệm 1-Click với CV mẫu (dành cho Giám khảo)
                </div>

                {/* 3 Sample CV Cards */}
                <div className="sample-grid">
                  {samples.map((sample) => {
                    const isSelected = selectedSampleId === sample.sample_id;
                    return (
                      <button
                        key={sample.sample_id}
                        type="button"
                        disabled={isSubmitting}
                        className="sample-card"
                        aria-pressed={isSelected}
                        onClick={() => handleSelectSample(sample.sample_id)}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                          }}
                        >
                          <span className={`role-pill ${ROLE_META[sample.role].toneClass}`}>
                            {sample.role}
                          </span>
                          {isSelected && (
                            <CheckCircle2
                              size={16}
                              style={{ color: 'var(--coral)' }}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <div className="sample-card__name">{sample.label}</div>
                        <p className="sample-card__bio">{sample.short_bio}</p>
                        <span
                          className="mono"
                          style={{
                            fontSize: '11px',
                            color: isSelected ? 'var(--coral)' : 'var(--text-muted)',
                          }}
                        >
                          {isSelected ? 'Đã chọn · 0 token AI' : 'Chọn nhanh →'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Panel: Exact Backend Enum Selectors */}
              <div className="surface-card panel">
                <div>
                  <h2 className="heading-card">2. Mục tiêu &amp; Quỹ thời gian</h2>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                    Đồng bộ nhịp độ cam kết để lọc đội cùng tần số
                  </p>
                </div>

                {/* Goal Selector (try_hard | explore) */}
                <div className="field">
                  <span className="field__label">Mục tiêu tham gia (goal)</span>
                  <div className="pill-group" role="group" aria-label="Chọn mục tiêu">
                    <button
                      type="button"
                      className="choice-tile"
                      disabled={isSubmitting}
                      aria-pressed={goal === 'try_hard'}
                      onClick={() => setGoal('try_hard')}
                    >
                      <span className="choice-tile__title">
                        <Flame size={15} className="text-coral" aria-hidden="true" />
                        Try-hard lấy giải
                      </span>
                      <span className="choice-tile__sub">Kỷ luật tiến độ, mục tiêu giải thưởng</span>
                    </button>

                    <button
                      type="button"
                      className="choice-tile"
                      disabled={isSubmitting}
                      aria-pressed={goal === 'explore'}
                      onClick={() => setGoal('explore')}
                    >
                      <span className="choice-tile__title">
                        <Sprout size={15} style={{ color: 'var(--emerald)' }} aria-hidden="true" />
                        Trải nghiệm học hỏi
                      </span>
                      <span className="choice-tile__sub">Cọ xát thực tế, mở rộng kết nối</span>
                    </button>
                  </div>
                </div>

                {/* Hours per week Selector (lt5 | 5_10 | gt10) */}
                <div className="field">
                  <span className="field__label">Quỹ thời gian mỗi tuần (hours_per_week)</span>
                  <div className="pill-group" role="group" aria-label="Chọn quỹ thời gian">
                    {(
                      [
                        { value: 'lt5', label: '< 5h/tuần', sub: 'Nhẹ nhàng' },
                        { value: '5_10', label: '5–10h/tuần', sub: 'Cân bằng' },
                        { value: 'gt10', label: '> 10h/tuần', sub: 'Chạy sprint' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className="choice-tile"
                        style={{ minWidth: '100px' }}
                        disabled={isSubmitting}
                        aria-pressed={hoursPerWeek === opt.value}
                        onClick={() => setHoursPerWeek(opt.value)}
                      >
                        <span className="choice-tile__title">
                          <Clock size={13} aria-hidden="true" />
                          {opt.label}
                        </span>
                        <span className="choice-tile__sub">{opt.sub}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Errors */}
                {(localError || error) && (
                  <div className="error-box" role="alert">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                      <AlertTriangle size={16} aria-hidden="true" />
                      <span>
                        {error?.errorCode === 'RATE_LIMIT_EXCEEDED'
                          ? 'Đã chạm giới hạn lượt phân tích AI trực tiếp'
                          : 'Không thể xử lý CV'}
                      </span>
                    </div>
                    <p style={{ fontSize: '12.5px', lineHeight: 1.5 }}>{localError || error?.message}</p>
                    {error?.errorCode === 'RATE_LIMIT_EXCEEDED' && samples.length > 0 && (
                      <button
                        type="button"
                        className="btn btn--white btn--sm"
                        style={{ width: 'fit-content' }}
                        onClick={() => handleSelectSample(samples[0].sample_id)}
                      >
                        <Sparkles size={13} aria-hidden="true" />
                        Chọn ngay CV mẫu 1-Click (không giới hạn)
                      </button>
                    )}
                  </div>
                )}

                {/* 3-Step Telemetry Loader */}
                {isSubmitting && (
                  <div className="loader-box" role="status" aria-live="polite">
                    {TELEMETRY_STEPS.map((label, idx) => {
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
                            <CheckCircle2 size={15} aria-hidden="true" />
                          ) : isActive ? (
                            <Loader2 size={15} className="spin text-coral" aria-hidden="true" />
                          ) : (
                            <span
                              style={{
                                width: '7px',
                                height: '7px',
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
                        Động cơ máy chủ đang khởi động lại (cold-start), vui lòng chờ thêm vài giây...
                      </div>
                    )}
                  </div>
                )}

                {/* Primary Coral-Rose CTA */}
                <button
                  type="submit"
                  className="btn btn--primary btn--lg"
                  style={{ width: '100%', marginTop: 'auto' }}
                  disabled={!canSubmit}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={17} className="spin" aria-hidden="true" />
                      Đang khởi tạo Astronaut Pass...
                    </>
                  ) : (
                    <>
                      <Sparkles size={17} aria-hidden="true" />
                      Khởi tạo Astronaut Pass &amp; Quét Radar
                      <ArrowRight size={17} aria-hidden="true" />
                    </>
                  )}
                </button>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontSize: '12px',
                    color: 'var(--text-muted)',
                  }}
                >
                  <ShieldCheck size={14} style={{ color: 'var(--emerald)', flexShrink: 0 }} />
                  <span>Số điện thoại được ẩn trước khi gửi AI · Mọi kỹ năng đều có trích dẫn</span>
                </div>
              </div>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
