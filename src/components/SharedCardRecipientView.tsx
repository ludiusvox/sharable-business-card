import React from 'react';
import { CardProfile } from '../types/card';
import { normalizeExternalUrl } from '../utils/vcard';
import { InteractiveCard3D } from './InteractiveCard3D';

interface SharedCardRecipientViewProps {
  profile: CardProfile;
  onDownloadVCard: () => void;
  onCopyText: (text: string, label: string) => void;
  onDismiss: () => void;
}

export const SharedCardRecipientView: React.FC<SharedCardRecipientViewProps> = ({
  profile,
  onDownloadVCard,
  onCopyText,
  onDismiss,
}) => {
  const websiteHref = normalizeExternalUrl(profile.websiteUrl);
  const linkedinHref = normalizeExternalUrl(profile.linkedinUrl);

  return (
    <div className="min-h-screen bg-background text-on-surface flex flex-col">
      <header className="sticky top-0 z-30 pt-safe bg-surface/85 backdrop-blur-xl border-b border-outline-variant/20">
        <div className="max-w-4xl mx-auto h-14 lg:h-16 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-surface-container-high flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-primary text-[20px]">contactless</span>
            </div>
            <span className="font-display text-lg font-extrabold text-on-surface tracking-tight">
              Sovereign ID
            </span>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="px-3.5 py-2 rounded-lg bg-surface-container-high hover:bg-surface-bright text-xs font-semibold text-on-surface transition-colors whitespace-nowrap"
          >
            My Own Card
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 lg:px-8 py-6 lg:py-10 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3 bg-surface-container-low px-4 py-2.5 rounded-xl">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[18px]">verified</span>
            <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface">
              Shared Digital Business Card
            </span>
          </div>
          <span className="text-[11px] font-mono text-outline tabular-nums">
            {profile.passSerial}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7">
            <InteractiveCard3D
              profile={profile}
              includeCompany={true}
              onCopyVCard={onDownloadVCard}
            />
          </div>

          <div className="lg:col-span-5 flex flex-col gap-4">
            <button
              type="button"
              onClick={onDownloadVCard}
              className="w-full h-12 rounded-xl bg-primary-container hover:bg-inverse-primary text-on-primary-container text-sm font-semibold flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.99]"
            >
              <span className="material-symbols-outlined text-[20px]">person_add</span>
              <span>Save to Contacts (.vcf)</span>
            </button>

            <section className="bg-surface-container-low rounded-2xl p-4 flex flex-col gap-3">
              <span className="text-[10px] font-bold uppercase tracking-widest text-outline">
                Direct Contact Details
              </span>

              {profile.email.trim() && (
                <button
                  type="button"
                  onClick={() => onCopyText(profile.email, 'Work Email')}
                  className="bg-surface-container hover:bg-surface-container-high rounded-xl p-3 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <span className="text-[9px] font-bold text-outline uppercase tracking-wider block">
                      Work Email
                    </span>
                    <span className="text-xs font-mono text-on-surface truncate block mt-0.5">
                      {profile.email}
                    </span>
                  </div>
                  <span className="material-symbols-outlined text-outline text-[16px] shrink-0">
                    content_copy
                  </span>
                </button>
              )}

              {profile.phone.trim() && (
                <button
                  type="button"
                  onClick={() => onCopyText(profile.phone, 'Phone Number')}
                  className="bg-surface-container hover:bg-surface-container-high rounded-xl p-3 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <span className="text-[9px] font-bold text-outline uppercase tracking-wider block">
                      Direct Phone
                    </span>
                    <span className="text-xs font-mono text-on-surface truncate block mt-0.5">
                      {profile.phone}
                    </span>
                  </div>
                  <span className="material-symbols-outlined text-outline text-[16px] shrink-0">
                    content_copy
                  </span>
                </button>
              )}

              {websiteHref && (
                <a
                  href={websiteHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-surface-container hover:bg-surface-container-high rounded-xl p-3 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <span className="text-[9px] font-bold text-outline uppercase tracking-wider block">
                      Website
                    </span>
                    <span className="text-xs text-primary truncate block mt-0.5">
                      {profile.websiteUrl}
                    </span>
                  </div>
                  <span className="material-symbols-outlined text-outline text-[16px] shrink-0">
                    open_in_new
                  </span>
                </a>
              )}

              {linkedinHref && (
                <a
                  href={linkedinHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-surface-container hover:bg-surface-container-high rounded-xl p-3 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <span className="text-[9px] font-bold text-outline uppercase tracking-wider block">
                      LinkedIn
                    </span>
                    <span className="text-xs text-primary truncate block mt-0.5">
                      {profile.linkedinUrl}
                    </span>
                  </div>
                  <span className="material-symbols-outlined text-outline text-[16px] shrink-0">
                    open_in_new
                  </span>
                </a>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};
