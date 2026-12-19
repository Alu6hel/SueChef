import React from 'react';
import { useSueChef } from '../../context/SueChefContext';
import { WorkstationId } from '../../types';
import { getCountryInfo } from '../../services/countries';
import { sound } from '../../services/soundEngine';
import { AluLogo } from '../Branding/AluLogo';
import { SueChefOwlHeaderAvatar } from '../Mascot/SueChefOwlHeaderAvatar';
import { formatDisplayCaption } from '../../services/caseUtils';
import { 
  Home,
  Scale, 
  FileText, 
  Search, 
  FolderSearch, 
  Gavel, 
  ShieldCheck, 
  Calculator, 
  FolderGit2, 
  Sparkles, 
  Layers, 
  Settings, 
  Clock, 
  Lightbulb, 
  Building,
  Users,
  ArrowLeft,
  Crown,
  Languages
} from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../../services/i18n';

export const Header: React.FC = () => {
  const { 
    country,
    language,
    setLanguage,
    t,
    activeWorkstation,
    setActiveWorkstation,
    activeCase,
    setIsCaseManagerOpen,
    setIsPartiesModalOpen,
    setIsQuickSearchOpen,
    setIsTourOpen,
    setIsSettingsOpen,
    setIsPricingModalOpen,
    setIsUplModalOpen
  } = useSueChef();

  const [isLangDropdownOpen, setIsLangDropdownOpen] = React.useState(false);
  const currentLangInfo = SUPPORTED_LANGUAGES.find(l => l.code === language) || SUPPORTED_LANGUAGES[0];

  const currCountry = getCountryInfo(country);
  const plaintiff = activeCase.parties.find(p => p.role === 'plaintiff');
  const defendant = activeCase.parties.find(p => p.role === 'defendant');
  const { shortTitle, fullTitle } = formatDisplayCaption(activeCase.title, plaintiff?.name, defendant?.name);

  // Numbered workstation tabs starting with Home
  const workstations: { id: WorkstationId; stepNum?: string; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'home', label: t('navHome', 'Home'), icon: <Home className="w-4 h-4" /> },
    { id: 'claim-kitchen', stepNum: '1', label: t('navBuildCase', 'Build Case'), icon: <Scale className="w-4 h-4" /> },
    { id: 'evidence-locker', stepNum: '2', label: t('navEvidence', 'Evidence & Proof'), icon: <ShieldCheck className="w-4 h-4" />, badge: 'SHA256' },
    { id: 'pleading-builder', stepNum: '3', label: t('navCourtPapers', 'Court Papers'), icon: <FileText className="w-4 h-4" /> },
    { id: 'settlement-matrix', stepNum: '4', label: t('navDemandSettle', 'Demand & Settle'), icon: <Calculator className="w-4 h-4" /> },
    { id: 'second-opinion', stepNum: '5', label: t('navCaseStrategy', 'Case Strategy'), icon: <Lightbulb className="w-4 h-4" />, badge: 'Strategy' },
    { id: 'legal-services', stepNum: '6', label: t('navLegalAid', 'Legal Aid & Courts'), icon: <Building className="w-4 h-4" />, badge: 'Verified' },
    { id: 'discovery-studio', stepNum: '7', label: t('navRequestEvidence', 'Request Evidence'), icon: <FolderSearch className="w-4 h-4" /> },
    { id: 'trial-prep', stepNum: '8', label: t('navTrialPrep', 'Trial Prep'), icon: <Gavel className="w-4 h-4" /> },
    { id: 'sol-watcher', stepNum: '9', label: t('navSolDocket', 'SOL Docket'), icon: <Clock className="w-4 h-4" /> },
    { id: 'service-tracker', stepNum: '10', label: t('navServiceProof', 'Service & Proof'), icon: <Clock className="w-4 h-4" /> },
    { id: 'legalese-decoder', stepNum: '11', label: t('navLegalDecoder', 'Legal Decoder'), icon: <Layers className="w-4 h-4" /> },
    { id: 'attorney-dossier', stepNum: '12', label: t('navAttorneyBinder', 'Attorney Binder'), icon: <FileText className="w-4 h-4" />, badge: 'Savings' },
    { id: 'security-vault', stepNum: '13', label: t('navSecurityVault', 'Security Vault'), icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  return (
    <header className="border-b-2 border-[var(--border-color)] bg-[var(--bg-secondary)] sticky top-0 z-40 transition-colors shadow-md">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-4 py-2 sm:py-2.5 space-y-2">
        {/* Top Tier: Alu Brand, Case Switcher, Quick Search, Tour & Settings */}
        <div className="flex items-center justify-between gap-1 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {activeWorkstation !== 'home' && (
              <button
                onClick={() => {
                  sound.playClick();
                  setActiveWorkstation('home');
                }}
                className="btn-geom px-2 sm:px-2.5 py-1.5 text-xs font-bold bg-[var(--accent-gold)] text-slate-950 hover:opacity-90 transition-all flex items-center gap-1 shadow-md shrink-0 select-none animate-in fade-in slide-in-from-left-2 duration-150"
                title="Return to Home Dashboard"
              >
                <ArrowLeft className="w-3.5 h-3.5 stroke-[2.5]" />
                <span className="text-[11px] font-extrabold hidden xs:inline">Back</span>
              </button>
            )}

            {/* Official SueChef Logo & Platform Name (Clickable -> Home) */}
            <button
              onClick={() => {
                sound.playClick();
                setActiveWorkstation('home');
              }}
              className="flex items-center gap-1.5 sm:gap-2 text-left hover:opacity-90 transition-opacity shrink-0 select-none"
              title="Return to Home Dashboard"
            >
              <AluLogo size="md" showLabel={true} />
              <div className="hidden xl:flex items-center gap-2 pl-3 border-l-2 border-[var(--border-color)]">
                <span className="text-[11px] font-mono uppercase px-2.5 py-1 bg-[var(--badge-bg)] border border-[var(--badge-border)] text-[var(--accent-gold)] custom-geometry font-bold tracking-wider">
                  CIVIL DISPUTE SUITE
                </span>
              </div>
            </button>
          </div>

          {/* Center: Active Dispute Switcher & Edit Parties */}
          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1 max-w-[280px] xs:max-w-[340px] sm:max-w-md mx-0 sm:mx-2">
            <button
              onClick={() => {
                sound.playClick();
                setIsCaseManagerOpen(true);
              }}
              className="btn-geom flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 text-xs md:text-sm bg-[var(--bg-card)] border-2 border-[var(--border-color)] text-[var(--text-main)] hover:border-[var(--accent-gold)] transition-all shadow-sm min-w-0 flex-1"
              title={`Active Dispute: ${fullTitle} (Click to switch cases)`}
            >
              <FolderGit2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--accent-gold)] shrink-0" />
              <div className="flex flex-col text-left leading-tight min-w-0 flex-1">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="font-bold font-serif text-xs md:text-sm truncate text-[var(--text-main)]" title={fullTitle}>
                    {shortTitle}
                  </span>
                  <span className="text-xs shrink-0">{currCountry.flag}</span>
                </div>
                <span className="text-[9px] sm:text-[10px] font-mono text-[var(--accent-gold)] truncate">
                  {(country === 'US' || !country) ? activeCase.state : currCountry.name} • {activeCase.claimEvaluation.category.replace(/_/g, ' ').toUpperCase()}
                </span>
              </div>
            </button>

            <button
              onClick={() => {
                sound.playClick();
                setIsPartiesModalOpen(true);
              }}
              className="btn-geom p-1.5 sm:px-2.5 sm:py-2 text-xs bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-all shrink-0 flex items-center gap-1 shadow-sm"
              title="Edit Dispute Parties (You & Opponent names / details)"
            >
              <Users className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0" />
              <span className="hidden md:inline text-[11px] font-bold">{t('btnEditParties', 'Edit Parties')}</span>
            </button>
          </div>

          {/* Right Tools: Tour, Search, Language & Settings */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Quick Search Shortcut */}
            <button
              onClick={() => {
                sound.playClick();
                setIsQuickSearchOpen(true);
              }}
              id="btn-header-search" className="btn-geom flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-xs bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] hover:border-[var(--accent-gold)] transition-all shadow-sm shrink-0"
              title="Global Legal Command Palette (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
              <span className="hidden md:inline font-bold">{t('btnSearch', 'Search')}</span>
              <kbd className="hidden lg:inline-block text-[10px] font-mono bg-[var(--bg-secondary)] px-1.5 py-0.5 border border-[var(--border-color)] text-[var(--text-muted)]">
                ⌘K
              </kbd>
            </button>

            {/* Step-by-Step Tour Guide Button */}
            <button
              onClick={() => {
                sound.playClick();
                setIsTourOpen(true);
              }}
              className="btn-geom flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3.5 py-1.5 sm:py-2 text-xs md:text-sm bg-[var(--accent-gold)] text-slate-950 hover:opacity-90 transition-all font-bold shadow-sm shrink-0"
              title="Start Interactive Guided Tour"
            >
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-950 fill-slate-950" />
              <span className="hidden sm:inline">{t('btnGuidedTour', 'Tour Guide')}</span>
            </button>

            {/* Pro Tiers Commercial Modal Button */}
            <button
              onClick={() => {
                sound.playClick();
                setIsPricingModalOpen(true);
              }}
              id="btn-header-pricing"
              className="btn-geom flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-xs md:text-sm bg-[var(--bg-card)] border border-[var(--accent-gold)] text-[var(--accent-gold)] hover:bg-[var(--bg-hover)] transition-all font-bold shadow-sm shrink-0"
              title="Commercial Litigation Tiers & Licensing"
            >
              <Crown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--accent-gold)]" />
              <span className="hidden sm:inline">{t('btnCommercialTiers', 'Pro Tiers')}</span>
            </button>

            {/* Language Switcher Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  sound.playClick();
                  setIsLangDropdownOpen(prev => !prev);
                }}
                className="btn-geom flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 text-xs md:text-sm bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] hover:border-[var(--accent-gold)] transition-all font-bold shadow-sm shrink-0"
                title={`Language: ${currentLangInfo.name}`}
              >
                <span className="text-base">{currentLangInfo.flag}</span>
                <span className="hidden xl:inline text-[11px] font-mono">{currentLangInfo.nativeName}</span>
              </button>

              {isLangDropdownOpen && (
                <div className="absolute right-0 mt-1.5 w-48 bg-[var(--bg-card)] border-2 border-[var(--accent-gold)] shadow-2xl custom-geometry z-50 p-1.5 space-y-1 animate-in fade-in duration-150">
                  <div className="px-2 py-1 text-[10px] font-mono text-[var(--text-muted)] uppercase border-b border-[var(--border-color)] font-bold">
                    {t('selectLanguage', 'Select Language')}
                  </div>
                  {SUPPORTED_LANGUAGES.map(langItem => (
                    <button
                      key={langItem.code}
                      onClick={() => {
                        sound.playClick();
                        setLanguage(langItem.code);
                        setIsLangDropdownOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 text-xs custom-geometry flex items-center justify-between transition-all ${
                        language === langItem.code
                          ? 'bg-[var(--accent-gold)] text-slate-950 font-bold'
                          : 'text-[var(--text-main)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span>{langItem.flag}</span>
                        <span>{langItem.nativeName}</span>
                      </span>
                      {language === langItem.code && <span className="text-[10px]">✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Docked Judge Hoot Header Companion (only renders in 'docked' mode) */}
            <SueChefOwlHeaderAvatar />

            {/* Settings Button */}
            <button
              onClick={() => {
                sound.playClick();
                setIsSettingsOpen(true);
              }}
              className="btn-geom flex items-center gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-xs md:text-sm bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] hover:bg-[var(--bg-hover)] hover:border-[var(--accent-gold)] transition-all shrink-0"
              title="Application Settings & Country Laws"
            >
              <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--accent-gold)]" />
              <span className="hidden sm:inline">{t('btnSettings', 'Settings')}</span>
            </button>
          </div>
        </div>

        {/* Workstation Step Tabs Navigation Bar (Scrollable) */}
        <nav className="flex items-center gap-2 overflow-x-auto w-full pb-1 scrollbar-none pt-1 border-t border-[var(--border-color)]/60">
          {workstations.map(ws => {
            const isActive = activeWorkstation === ws.id;
            return (
              <button
                key={ws.id}
                ref={el => {
                  if (isActive && el) {
                    el.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
                  }
                }}
                onClick={() => {
                  sound.playClick();
                  setActiveWorkstation(ws.id);
                }}
                className={`tab-geom flex items-center gap-2 px-3.5 py-2 text-xs md:text-sm font-bold whitespace-nowrap transition-all border-2 ${
                  isActive 
                    ? 'bg-[var(--accent-gold)] text-slate-950 font-extrabold border-[var(--accent-gold)] shadow-md' 
                    : 'bg-[var(--bg-card)] text-[var(--text-muted)] border-[var(--border-color)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-main)] hover:border-[var(--accent-gold)]/50'
                }`}
              >
                {ws.stepNum && (
                  <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-mono font-bold ${
                    isActive ? 'bg-slate-950 text-amber-400' : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'
                  }`}>
                    {ws.stepNum}
                  </div>
                )}
                {ws.icon}
                <span>{ws.label}</span>
                {ws.badge && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-bold uppercase ${
                    isActive 
                      ? 'bg-slate-950/20 text-slate-950' 
                      : 'bg-[var(--bg-primary)] text-[var(--accent-gold)] border border-[var(--border-color)]'
                  }`}>
                    {ws.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
