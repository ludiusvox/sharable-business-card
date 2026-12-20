import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BootSetupScreen } from './components/BootSetupScreen';
import { BottomNav } from './components/BottomNav';
import { CardDetailsTab } from './components/CardDetailsTab';
import { NfcBroadcastView } from './components/NfcBroadcastView';
import { SharedCardRecipientView } from './components/SharedCardRecipientView';
import { ShareSheetModal } from './components/ShareSheetModal';
import { ShareTab } from './components/ShareTab';
import { TopBar } from './components/TopBar';
import {
  createEmptyProfile,
  DEFAULT_RULES,
} from './data/defaults';
import {
  AppTab,
  BroadcastRules,
  CardProfile,
  RedactableField,
} from './types/card';
import {
  buildShareLink,
  copyText,
  downloadVCard,
  parseSharedCardFromUrl,
  shareVCard,
} from './utils/vcard';

const STORAGE_KEYS = {
  setupComplete: 'sovereign_id_setup_complete_v2',
  profile: 'sovereign_id_profile_v2',
  rules: 'sovereign_id_rules_v2',
};

function readStoredObject<T>(key: string, fallbackFactory: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallbackFactory();
    return { ...fallbackFactory(), ...JSON.parse(raw) };
  } catch {
    return fallbackFactory();
  }
}

function readSetupComplete(profile: CardProfile): boolean {
  try {
    return (
      localStorage.getItem(STORAGE_KEYS.setupComplete) === 'true' &&
      Boolean(profile.fullName.trim())
    );
  } catch {
    return false;
  }
}

function loadInitialCardState(): { profile: CardProfile; setupComplete: boolean } {
  const profile = readStoredObject(STORAGE_KEYS.profile, createEmptyProfile);
  return {
    profile,
    setupComplete: readSetupComplete(profile),
  };
}

export default function App() {
  const [initialState] = useState(loadInitialCardState);
  const [profile, setProfile] = useState<CardProfile>(initialState.profile);
  const [setupComplete, setSetupComplete] = useState<boolean>(initialState.setupComplete);
  const [sharedRecipientCard, setSharedRecipientCard] = useState<CardProfile | null>(() =>
    typeof window !== 'undefined' ? parseSharedCardFromUrl(window.location.search) : null
  );
  const [activeTab, setActiveTab] = useState<AppTab>('share');
  const [rules, setRules] = useState<BroadcastRules>(() =>
    readStoredObject(STORAGE_KEYS.rules, () => DEFAULT_RULES)
  );

  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [nfcBroadcastOpen, setNfcBroadcastOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
    } catch {
      // Ignore storage quota errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.rules, JSON.stringify(rules));
    } catch {
      // Ignore storage quota errors
    }
  }, [rules]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.setupComplete, setupComplete ? 'true' : 'false');
    } catch {
      // Ignore storage quota errors
    }
  }, [setupComplete]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const handleDismissSharedCard = () => {
    setSharedRecipientCard(null);
    if (typeof window !== 'undefined') {
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, '', cleanUrl);
    }
  };

  const handleCompleteBootSetup = (createdProfile: CardProfile) => {
    setProfile(createdProfile);
    setSetupComplete(true);
    setActiveTab('share');
    notify('Your digital business card is ready to share');
  };

  const handleCopy = async (text: string, label: string) => {
    if (!text.trim()) {
      notify(`${label} is not set yet`);
      return;
    }
    const ok = await copyText(text);
    notify(ok ? `${label} copied to clipboard` : `Unable to copy ${label}`);
  };

  const handleCopyShareLink = async () => {
    const url = buildShareLink(profile, rules.redactedFields);
    const ok = await copyText(url);
    notify(ok ? 'Shareable digital card link copied' : 'Unable to copy link');
  };

  const handleExportVCardFile = async (targetProfile: CardProfile = profile) => {
    const redacted = targetProfile === profile ? rules.redactedFields : [];
    const outcome = await downloadVCard(targetProfile, redacted, true);
    const holder = targetProfile.fullName.trim() || 'sovereign-id';
    if (outcome === 'downloaded') {
      notify(`Downloaded ${holder} vCard (.vcf)`);
    } else if (outcome === 'shared') {
      notify(`Exported ${holder} vCard (.vcf)`);
    }
  };

  const handleSaveCardDetails = (nextProfile: CardProfile, nextRules: BroadcastRules) => {
    setProfile({
      ...nextProfile,
      fullName: nextProfile.fullName.trim() || profile.fullName,
      title: nextProfile.title.trim(),
      company: nextProfile.company.trim(),
      department: nextProfile.department.trim(),
      officeAddress: nextProfile.officeAddress.trim(),
      taxId: nextProfile.taxId.trim(),
      phone: nextProfile.phone.trim(),
      email: nextProfile.email.trim(),
      linkedinUrl: nextProfile.linkedinUrl.trim(),
      websiteUrl: nextProfile.websiteUrl.trim(),
    });
    setRules(nextRules);
    notify('Card details saved successfully');
  };

  const handleToggleRedact = (field: RedactableField) => {
    setRules((prev) => {
      const exists = prev.redactedFields.includes(field);
      return {
        ...prev,
        redactedFields: exists
          ? prev.redactedFields.filter((f) => f !== field)
          : [...prev.redactedFields, field],
      };
    });
  };

  const handleOpenAndroidShare = async () => {
    if (Capacitor.isNativePlatform()) {
      const outcome = await shareVCard(
        profile,
        rules.redactedFields,
        true,
        rules.quickShareVcard
      );
      if (outcome === 'shared') {
        notify(
          rules.quickShareVcard
            ? `Shared ${profile.fullName || 'sovereign-id'} vCard`
            : 'Shared digital card link'
        );
      }
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const outcome = await shareVCard(
        profile,
        rules.redactedFields,
        true,
        rules.quickShareVcard
      );
      if (outcome === 'shared' || outcome === 'cancelled') {
        if (outcome === 'shared') {
          notify(
            rules.quickShareVcard
              ? `Shared ${profile.fullName || 'sovereign-id'} vCard`
              : 'Shared digital card link'
          );
        }
        return;
      }
    }

    setShareSheetOpen(true);
  };

  const handleResetSetup = () => {
    const freshProfile = createEmptyProfile();
    setProfile(freshProfile);
    setRules(DEFAULT_RULES);
    setShareSheetOpen(false);
    setNfcBroadcastOpen(false);
    setSetupComplete(false);
    setActiveTab('share');
  };

  if (sharedRecipientCard) {
    return (
      <>
        <SharedCardRecipientView
          profile={sharedRecipientCard}
          onDownloadVCard={() => handleExportVCardFile(sharedRecipientCard)}
          onCopyText={handleCopy}
          onDismiss={handleDismissSharedCard}
        />
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] max-w-[90vw] px-4 py-2.5 rounded-xl bg-surface-container-highest text-on-surface text-xs font-semibold shadow-2xl border border-primary/30 flex items-center gap-2 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-primary text-[16px]">check_circle</span>
            <span className="truncate">{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  // Boot-up screen loads on startup whenever no personal card has been initialized yet
  if (!setupComplete) {
    return (
      <BootSetupScreen
        initialProfile={profile}
        onComplete={handleCompleteBootSetup}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background text-on-surface flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenNfcBroadcast={() => setNfcBroadcastOpen(true)}
        onDownloadVCard={() => handleExportVCardFile(profile)}
        onCopyShareLink={handleCopyShareLink}
        onResetSetup={handleResetSetup}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto pt-18 lg:pt-24 pb-24 lg:pb-12 px-4 lg:px-8">
        {activeTab === 'share' && (
          <ShareTab
            profile={profile}
            rules={rules}
            onEditCard={() => setActiveTab('card')}
            onOpenShareSheet={handleOpenAndroidShare}
            onOpenNfcBeam={() => setNfcBroadcastOpen(true)}
            onCopyText={handleCopy}
            onDownloadVCard={() => handleExportVCardFile(profile)}
          />
        )}

        {activeTab === 'card' && (
          <CardDetailsTab
            profile={profile}
            rules={rules}
            onSave={handleSaveCardDetails}
          />
        )}
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

      <ShareSheetModal
        isOpen={shareSheetOpen}
        profile={profile}
        onClose={() => setShareSheetOpen(false)}
        onTriggerNearbyShare={() => setNfcBroadcastOpen(true)}
        onDownloadVCard={() => handleExportVCardFile(profile)}
        onCopyLink={handleCopyShareLink}
      />

      {nfcBroadcastOpen && (
        <NfcBroadcastView
          profile={profile}
          rules={rules}
          onBack={() => setNfcBroadcastOpen(false)}
          onToggleRedact={handleToggleRedact}
          onCopyLink={handleCopyShareLink}
          onDownloadVCard={() => handleExportVCardFile(profile)}
          onNotify={notify}
        />
      )}

      {/* Global Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[60] max-w-[90vw] px-4 py-2.5 rounded-xl bg-surface-container-highest text-on-surface text-xs font-semibold shadow-2xl border border-primary/30 flex items-center gap-2 whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-primary text-[16px]">check_circle</span>
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
