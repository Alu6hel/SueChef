import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { 
  ThemeId, 
  CornerGeometry, 
  WorkstationId, 
  CountryCode,
  SupportedLanguage,
  FontSizeScale,
  MascotMode,
  MascotRoamArea,
  CaseFile, 
  EvidenceItem, 
  PleadingParagraph,
  DamageItem,
  Party
} from '../types';
import { createDefaultCase } from '../services/defaultCase';
import { DISPUTE_BLUEPRINTS, createCustomDispute, CustomDisputeInput, generateElementsForCategory } from '../services/disputeTemplates';
import { getJurisdiction } from '../services/jurisdictions';
import { CryptoDbService } from '../services/cryptoDb';
import { sound } from '../services/soundEngine';
import { syncCaseWithParties, deriveCaseTitle, cleanPartyName } from '../services/caseUtils';
import { getCountryInfo } from '../services/countries';
import { EnforcementEngine } from '../services/enforcementEngine';
import { I18nService } from '../services/i18n';
import { isHolidaySeason } from '../services/holidaySeason';

const ALL_THEMES: ThemeId[] = [
  'chambers-onyx',
  'parchment-ink',
  'legal-slate',
  'emerald-chancery',
  'cyber-tribunal',
  'winter-pine',
];

interface SueChefContextType {
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  isHolidayWindow: boolean;
  cornerGeometry: CornerGeometry;
  setCornerGeometry: (geometry: CornerGeometry) => void;
  country: CountryCode;
  setCountry: (country: CountryCode) => void;
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: (key: string, fallback?: string) => string;
  format: (key: string, params: Record<string, string | number>, fallback?: string) => string;
  fontSizeScale: FontSizeScale;
  setFontSizeScale: (scale: FontSizeScale) => void;
  mascotMode: MascotMode;
  setMascotMode: (mode: MascotMode) => void;
  mascotRoamArea: MascotRoamArea;
  setMascotRoamArea: (area: MascotRoamArea) => void;
  activeWorkstation: WorkstationId;
  setActiveWorkstation: (id: WorkstationId) => void;
  activeCase: CaseFile;
  updateActiveCase: (updater: (prev: CaseFile) => CaseFile) => void;
  updateParty: (partyId: string, partial: Partial<Party>) => void;
  updatePartiesAndTitle: (
    plaintiffData: Partial<Party> & { name: string },
    defendantData: Partial<Party> & { name: string },
    customTitle?: string
  ) => void;
  updateCaseTitle: (title: string) => void;
  loadBlueprint: (blueprintId: string) => void;
  createNewCase: (title: string, state: string, category: string) => void;
  createCustomCase: (input: CustomDisputeInput) => void;
  isMuted: boolean;
  toggleMute: () => boolean;
  setMuted: (muted: boolean) => void;
  updateEnforcementPlan: (partial: Partial<import('../types').EnforcementPlan>) => void;
  updateBatesConfig: (config: Partial<import('../types').BatesStampConfig>) => void;
  setPipelineStage: (stage: import('../types').CaseFile['pipelineStage']) => void;
  soundEnabled: boolean;
  toggleSound: () => void;
  panicWipe: () => Promise<void>;
  exportCaseBundle: () => string;
  importCaseBundle: (jsonString: string) => Promise<void>;
  totalDamages: number;
  estimatedParalegalSavings: number;
  recalculateMeritScore: () => number;
  addEvidence: (evidence: Omit<EvidenceItem, 'id' | 'sha256Hash'> & { sha256Hash?: string }) => Promise<void>;
  updateParagraph: (id: string, newContent: string) => void;
  isCaseManagerOpen: boolean;
  setIsCaseManagerOpen: (open: boolean) => void;
  isPartiesModalOpen: boolean;
  setIsPartiesModalOpen: (open: boolean) => void;
  isQuickSearchOpen: boolean;
  setIsQuickSearchOpen: (open: boolean) => void;
  isTourOpen: boolean;
  setIsTourOpen: (open: boolean) => void;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;
  isOnboardingOpen: boolean;
  setIsOnboardingOpen: (open: boolean) => void;
  isUplModalOpen: boolean;
  setIsUplModalOpen: (open: boolean) => void;
  isPricingModalOpen: boolean;
  setIsPricingModalOpen: (open: boolean) => void;
  isReferralModalOpen: boolean;
  setIsReferralModalOpen: (open: boolean) => void;
  exportEncryptedVault: (passphrase: string) => Promise<string>;
  importEncryptedVault: (payload: string, passphrase: string) => Promise<void>;
}

const SueChefContext = createContext<SueChefContextType | undefined>(undefined);

export const SueChefProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isHolidayWindow, setIsHolidayWindow] = useState<boolean>(() => isHolidaySeason());

  const [theme, setThemeState] = useState<ThemeId>(() => {
    const raw = localStorage.getItem('suechef_theme') as ThemeId | null;
    let initial: ThemeId = (raw && ALL_THEMES.includes(raw)) ? raw : 'chambers-onyx';
    if (isHolidaySeason()) {
      const autoKey = `suechef_xmas_auto_${new Date().getFullYear()}`;
      try {
        if (!localStorage.getItem(autoKey)) {
          initial = 'winter-pine';
          localStorage.setItem(autoKey, '1');
        }
      } catch (_) {
        initial = 'winter-pine';
      }
    } else if (initial === 'winter-pine') {
      initial = 'chambers-onyx';
    }
    return initial;
  });

  const [cornerGeometry, setCornerGeometryState] = useState<CornerGeometry>(() => {
    return (localStorage.getItem('suechef_geometry') as CornerGeometry) || 'sharp';
  });

  const [country, setCountryState] = useState<CountryCode>(() => {
    return (localStorage.getItem('suechef_country') as CountryCode) || 'US';
  });

  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    I18nService.init();
    return I18nService.getLanguage();
  });

  const setLanguage = (newLang: SupportedLanguage) => {
    sound.playClick();
    setLanguageState(newLang);
    I18nService.setLanguage(newLang);
  };

  const t = (key: string, fallback?: string): string => {
    return I18nService.t(key, fallback);
  };

  const format = (key: string, params: Record<string, string | number>, fallback?: string): string => {
    return I18nService.format(key, params, fallback);
  };

  const [fontSizeScale, setFontSizeScaleState] = useState<FontSizeScale>(() => {
    return (localStorage.getItem('suechef_font_scale') as FontSizeScale) || 'normal';
  });

  const [mascotMode, setMascotModeState] = useState<MascotMode>(() => {
    try {
      const saved = localStorage.getItem('suechef_mascot_mode');
      if (saved === 'roaming' || saved === 'docked' || saved === 'off') return saved;
    } catch (_) {}
    return 'roaming';
  });

  const [mascotRoamArea, setMascotRoamAreaState] = useState<MascotRoamArea>(() => {
    try {
      const saved = localStorage.getItem('suechef_mascot_roam_area');
      if (saved === 'all' || saved === 'edges') return saved;
    } catch (_) {}
    return 'all';
  });

  const setMascotMode = (mode: MascotMode) => {
    sound.playClick();
    setMascotModeState(mode);
    try { localStorage.setItem('suechef_mascot_mode', mode); } catch (_) {}
  };

  const setMascotRoamArea = (area: MascotRoamArea) => {
    sound.playClick();
    setMascotRoamAreaState(area);
    try { localStorage.setItem('suechef_mascot_roam_area', area); } catch (_) {}
  };

  const [activeWorkstation, setActiveWorkstationState] = useState<WorkstationId>('home');
  const [activeCase, setActiveCase] = useState<CaseFile>(() => {
    try {
      const saved = localStorage.getItem('suechef_active_case_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.id && parsed.parties && parsed.claimEvaluation) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to parse cached case data:', e);
    }
    return createDefaultCase();
  });
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  
  // Modals
  const [isCaseManagerOpen, setIsCaseManagerOpen] = useState<boolean>(false);
  const [isPartiesModalOpen, setIsPartiesModalOpen] = useState<boolean>(false);
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState<boolean>(false);
  const [isTourOpen, setIsTourOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() => {
    return !localStorage.getItem('suechef_onboarded_location');
  });
  const [isUplModalOpen, setIsUplModalOpen] = useState<boolean>(() => {
    return !localStorage.getItem('suechef_upl_accepted');
  });
  const [isPricingModalOpen, setIsPricingModalOpen] = useState<boolean>(false);
  const [isReferralModalOpen, setIsReferralModalOpen] = useState<boolean>(false);

  // Auto-sync country with active case to prevent jurisdiction/currency clash
  useEffect(() => {
    if (activeCase.country && activeCase.country !== country) {
      setCountryState(activeCase.country);
      localStorage.setItem('suechef_country', activeCase.country);
    }
  }, [activeCase.id, activeCase.country]);

  // Apply live multilingual DOM translations when language or workstation changes
  useEffect(() => {
    I18nService.applyDomTranslations(language);
  }, [language, activeWorkstation, activeCase.id]);

  // Apply theme classes to document root
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove(
      'theme-chambers-onyx', 
      'theme-parchment-ink', 
      'theme-legal-slate', 
      'theme-emerald-chancery', 
      'theme-cyber-tribunal',
      'theme-winter-pine',
      'dark',
      'light'
    );
    root.classList.add(`theme-${theme}`);
    if (theme === 'parchment-ink') {
      root.classList.add('light');
    } else {
      root.classList.add('dark');
    }
    const surfaceBg = theme === 'winter-pine' ? '#06140F' : theme === 'parchment-ink' ? '#F8F5EE' : '#0B0D13';
    root.style.backgroundColor = surfaceBg;
    if (document.body) document.body.style.backgroundColor = surfaceBg;
    localStorage.setItem('suechef_theme', theme);
  }, [theme]);

  // Listen for runtime holiday window overrides (verification & midnight rollover)
  useEffect(() => {
    const handleHolidayChange = () => {
      const active = isHolidaySeason();
      setIsHolidayWindow(active);
      if (active) {
        setThemeState('winter-pine');
      } else {
        setThemeState(prev => (prev === 'winter-pine' ? 'chambers-onyx' : prev));
      }
    };
    window.addEventListener('suechef:holiday-change', handleHolidayChange);
    return () => window.removeEventListener('suechef:holiday-change', handleHolidayChange);
  }, []);

  // Apply corner geometry class
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('geom-sharp', 'geom-chamfer', 'geom-smooth');
    root.classList.add(`geom-${cornerGeometry}`);
    localStorage.setItem('suechef_geometry', cornerGeometry);
  }, [cornerGeometry]);

  // Apply font size scale class
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('scale-normal', 'scale-large', 'scale-xlarge');
    root.classList.add(`scale-${fontSizeScale}`);
    localStorage.setItem('suechef_font_scale', fontSizeScale);
  }, [fontSizeScale]);

  // Global keyboard shortcuts (Ctrl+K or Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickSearchOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Auto-save active case to encrypted IndexedDB on changes
  useEffect(() => {
    CryptoDbService.saveCase(activeCase).catch(err => {
      console.error('Failed to auto-save case to IndexedDB:', err);
    });
  }, [activeCase]);

  const setTheme = (newTheme: ThemeId) => {
    sound.playClick();
    const safeTheme: ThemeId = (newTheme === 'winter-pine' && !isHolidaySeason()) ? 'chambers-onyx' : newTheme;
    setThemeState(safeTheme);
  };

  const setCornerGeometry = (newGeom: CornerGeometry) => {
    sound.playClick();
    setCornerGeometryState(newGeom);
  };

  const setCountry = (newCountry: CountryCode) => {
    sound.playClick();
    setCountryState(newCountry);
    localStorage.setItem('suechef_country', newCountry);
    const countryInfo = getCountryInfo(newCountry);
    updateActiveCase(prev => {
      const nextState = newCountry === 'US' ? (prev.state || 'CA') :
        newCountry === 'GB' ? 'England & Wales' :
        newCountry === 'CA' ? 'Ontario' :
        newCountry === 'NG' ? 'Lagos' :
        newCountry === 'AU' ? 'NSW' :
        newCountry === 'DE' ? 'Berlin' : 'Global';
      return {
        ...prev,
        country: newCountry,
        state: nextState,
        courtName: countryInfo.smallClaimsName,
        claimEvaluation: {
          ...prev.claimEvaluation,
          smallClaimsLimit: countryInfo.defaultLimit
        }
      };
    });
  };

  const setFontSizeScale = (newScale: FontSizeScale) => {
    sound.playClick();
    setFontSizeScaleState(newScale);
    localStorage.setItem('suechef_font_scale', newScale);
  };

  const setActiveWorkstation = (id: WorkstationId) => {
    sound.playClick();
    setActiveWorkstationState(id);
  };

  const [isMuted, setIsMutedState] = useState<boolean>(() => sound.isMuted);

  const toggleMute = () => {
    const nextMuted = sound.toggleMute();
    setIsMutedState(nextMuted);
    if (!nextMuted) sound.playSuccessChime();
    return nextMuted;
  };

  const setMuted = (muted: boolean) => {
    sound.setMuted(muted);
    setIsMutedState(muted);
  };

  const updateEnforcementPlan = (partial: Partial<import('../types').EnforcementPlan>) => {
    updateActiveCase(prev => {
      const currentPlan = prev.enforcement || EnforcementEngine.createDefaultPlan(prev);
      return {
        ...prev,
        enforcement: {
          ...currentPlan,
          ...partial
        }
      };
    });
  };

  const updateBatesConfig = (config: Partial<import('../types').BatesStampConfig>) => {
    updateActiveCase(prev => ({
      ...prev,
      batesStampConfig: {
        ...(prev.batesStampConfig || {
          prefix: 'PLTF-',
          startingNumber: 1,
          digits: 4,
          position: 'bottom_right',
          fontSize: 12,
          includeDate: true
        }),
        ...config
      }
    }));
  };

  const setPipelineStage = (stage: import('../types').CaseFile['pipelineStage']) => {
    updateActiveCase(prev => ({
      ...prev,
      pipelineStage: stage
    }));
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    sound.enabled = next;
    setSoundEnabled(next);
    if (next) sound.playSuccessChime();
  };

  const updateActiveCase = (updater: (prev: CaseFile) => CaseFile) => {
    setActiveCase(prev => {
      const updated = updater(prev);
      updated.updatedAt = new Date().toISOString().split('T')[0];
      try {
        localStorage.setItem('suechef_active_case_data', JSON.stringify(updated));
        localStorage.setItem('suechef_last_active_case', updated.id);
      } catch (e) {
        console.warn('LocalStorage save failed:', e);
      }
      return updated;
    });
  };

  const updateParty = (partyId: string, partial: Partial<Party>) => {
    sound.playClick();
    updateActiveCase(prev => {
      const updatedParties = prev.parties.map(p => 
        p.id === partyId ? { ...p, ...partial, isPlaceholder: false } : p
      );
      const plaintiff = updatedParties.find(p => p.role === 'plaintiff');
      const defendant = updatedParties.find(p => p.role === 'defendant');

      if (partial.name && plaintiff && defendant) {
        return syncCaseWithParties(
          { ...prev, parties: updatedParties },
          plaintiff.name,
          defendant.name
        );
      }

      return {
        ...prev,
        parties: updatedParties
      };
    });
  };

  const updatePartiesAndTitle = (
    plaintiffData: Partial<Party> & { name: string },
    defendantData: Partial<Party> & { name: string },
    customTitle?: string
  ) => {
    sound.playGavelStrike();
    updateActiveCase(prev => {
      const pId = prev.parties.find(p => p.role === 'plaintiff')?.id || 'p_1';
      const dId = prev.parties.find(p => p.role === 'defendant')?.id || 'd_1';

      const mergedParties = prev.parties.map(p => {
        if (p.id === pId || p.role === 'plaintiff') {
          return { ...p, ...plaintiffData, role: 'plaintiff' as const, isPlaceholder: false };
        }
        if (p.id === dId || p.role === 'defendant') {
          return { ...p, ...defendantData, role: 'defendant' as const, isPlaceholder: false };
        }
        return p;
      });

      return syncCaseWithParties(
        { ...prev, parties: mergedParties },
        plaintiffData.name,
        defendantData.name,
        customTitle
      );
    });
  };

  const updateCaseTitle = (title: string) => {
    sound.playClick();
    updateActiveCase(prev => ({
      ...prev,
      title: title.trim() || prev.title
    }));
  };

  const loadBlueprint = (blueprintId: string) => {
    const found = DISPUTE_BLUEPRINTS.find(b => b.id === blueprintId);
    if (found) {
      setActiveCase(found.caseData);
      setIsCaseManagerOpen(false);
      sound.playGavelStrike();
    }
  };

  const createNewCase = (title: string, state: string, category: string) => {
    const base = createDefaultCase();
    const caseState = state || 'CA';
    const cat = (category || 'security_deposit') as any;
    const jurisdiction = getJurisdiction(caseState);
    const initialElements = generateElementsForCategory(cat, jurisdiction, 'Defendant');

    const newCase: CaseFile = {
      ...base,
      id: `case_${Date.now()}`,
      title: title || 'New Dispute Matter',
      country: country,
      state: caseState,
      courtName: jurisdiction.courtName,
      claimEvaluation: {
        ...base.claimEvaluation,
        category: cat,
        smallClaimsLimit: jurisdiction.smallClaimsLimitIndividual,
        damages: [],
        elements: initialElements
      },
      evidenceList: [],
      serviceRecords: [],
      solDocket: []
    };
    setActiveCase(newCase);
    setIsCaseManagerOpen(false);
    sound.playGavelStrike();
  };

  const createCustomCase = (input: CustomDisputeInput) => {
    const customCase = createCustomDispute(input);
    setActiveCase(customCase);
    setIsCaseManagerOpen(false);
    sound.playGavelStrike();
  };

  // Total Damages
  const totalDamages = activeCase.claimEvaluation.damages.reduce((acc, d) => acc + (d.amount || 0), 0);

  // Estimated Paralegal & Attorney Intake Billable Hours Saved
  const estimatedParalegalSavings = 18 * 275; // $4,950 estimated savings

  const recalculateMeritScore = (): number => {
    const totalElements = activeCase.claimEvaluation.elements.length;
    if (totalElements === 0) return 0;
    const satisfied = activeCase.claimEvaluation.elements.filter(e => e.isSatisfied).length;
    const baseRatio = satisfied / totalElements;
    
    const hasDamages = activeCase.claimEvaluation.damages.length > 0;
    const hasEvidence = activeCase.evidenceList.length > 0;
    
    let score = Math.round(baseRatio * 75);
    if (hasDamages) score += 15;
    if (hasEvidence) score += 10;
    return Math.min(100, Math.max(0, score));
  };

  const addEvidence = async (evidence: Omit<EvidenceItem, 'id' | 'sha256Hash'> & { sha256Hash?: string }) => {
    const id = `ev_${Date.now()}`;
    const hash = evidence.sha256Hash || await CryptoDbService.computeSha256(evidence.title + evidence.originalFileName + Date.now());
    const newExTag = `EXHIBIT ${String.fromCharCode(65 + activeCase.evidenceList.length)}`;
    
    const newItem: EvidenceItem = {
      ...evidence,
      id,
      sha256Hash: hash,
      exhibitTag: newExTag
    };

    updateActiveCase(prev => ({
      ...prev,
      evidenceList: [...prev.evidenceList, newItem]
    }));
    sound.playDocketStamp();
    window.dispatchEvent(new CustomEvent('suechef:owl-event', {
      detail: { type: 'evidence_added', exhibitTag: newExTag }
    }));
  };

  const updateParagraph = (id: string, newContent: string) => {
    updateActiveCase(prev => ({
      ...prev,
      pleadings: {
        ...prev.pleadings,
        paragraphs: prev.pleadings.paragraphs.map(p => 
          p.id === id ? { ...p, content: newContent } : p
        )
      }
    }));
  };

  const panicWipe = async () => {
    sound.playShredderWipe();
    await CryptoDbService.panicWipeAll();
    setActiveCase(createDefaultCase());
  };

  const exportCaseBundle = (): string => {
    sound.playDocketStamp();
    window.dispatchEvent(new CustomEvent('suechef:owl-event', {
      detail: { type: 'case_exported' }
    }));
    return CryptoDbService.exportBundle(activeCase);
  };

  const importCaseBundle = async (jsonString: string) => {
    try {
      const imported = CryptoDbService.importBundle(jsonString);
      setActiveCase(imported);
      await CryptoDbService.saveCase(imported);
      sound.playSuccessChime();
    } catch (e) {
      alert('Failed to import case bundle: invalid JSON schema.');
    }
  };

  const exportEncryptedVault = async (passphrase: string): Promise<string> => {
    sound.playDocketStamp();
    return CryptoDbService.exportEncryptedVault(activeCase, passphrase);
  };

  const importEncryptedVault = async (payload: string, passphrase: string): Promise<void> => {
    const loaded = await CryptoDbService.importEncryptedVault(payload, passphrase);
    setActiveCase(loaded);
    await CryptoDbService.saveCase(loaded);
    localStorage.setItem('suechef_active_case_data', JSON.stringify(loaded));
    sound.playSuccessChime();
  };

  return (
    <SueChefContext.Provider
      value={{
        theme,
        setTheme,
        isHolidayWindow,
        cornerGeometry,
        setCornerGeometry,
        country,
        setCountry,
        fontSizeScale,
        setFontSizeScale,
        mascotMode,
        setMascotMode,
        mascotRoamArea,
        setMascotRoamArea,
        activeWorkstation,
        setActiveWorkstation,
        activeCase,
        updateActiveCase,
        updateParty,
        updatePartiesAndTitle,
        updateCaseTitle,
        loadBlueprint,
        createNewCase,
        createCustomCase,
        isMuted,
        toggleMute,
        setMuted,
        updateEnforcementPlan,
        updateBatesConfig,
        setPipelineStage,
        soundEnabled,
        toggleSound,
        panicWipe,
        exportCaseBundle,
        importCaseBundle,
        totalDamages,
        estimatedParalegalSavings,
        recalculateMeritScore,
        addEvidence,
        updateParagraph,
        isCaseManagerOpen,
        setIsCaseManagerOpen,
        isPartiesModalOpen,
        setIsPartiesModalOpen,
        isQuickSearchOpen,
        setIsQuickSearchOpen,
        isTourOpen,
        setIsTourOpen,
        isSettingsOpen,
        setIsSettingsOpen,
        isOnboardingOpen,
        setIsOnboardingOpen,
        isUplModalOpen,
        setIsUplModalOpen,
        isPricingModalOpen,
        setIsPricingModalOpen,
        isReferralModalOpen,
        setIsReferralModalOpen,
        exportEncryptedVault,
        importEncryptedVault,
        language,
        setLanguage,
        t,
        format
      }}
    >
      {children}
    </SueChefContext.Provider>
  );
};

export const useSueChef = (): SueChefContextType => {
  const context = useContext(SueChefContext);
  if (!context) {
    throw new Error('useSueChef must be used within a SueChefProvider');
  }
  return context;
};
