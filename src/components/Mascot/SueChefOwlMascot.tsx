import React, { useEffect } from 'react';
import { useSueChef } from '../../context/SueChefContext';
import { getCountryInfo } from '../../services/countries';
import { owlEngine, OwlEventDetail } from '../../services/mascotOwlEngine';

interface SueChefOwlMascotProps {
  isAnyModalOpen: boolean;
}

export const SueChefOwlMascot: React.FC<SueChefOwlMascotProps> = ({ isAnyModalOpen }) => {
  const {
    theme,
    activeWorkstation,
    activeCase,
    country,
    totalDamages,
    recalculateMeritScore,
    mascotMode,
    mascotRoamArea,
  } = useSueChef();

  const countryInfo = getCountryInfo(country);
  const jurisdiction = country === 'US' ? activeCase.state : countryInfo.name;

  const satisfiedCount = activeCase.claimEvaluation.elements.filter(e => e.isSatisfied).length;
  const unsatisfiedCount = activeCase.claimEvaluation.elements.filter(e => !e.isSatisfied).length;
  const pW = Math.max(1, activeCase.evidenceList.length + satisfiedCount);
  const dW = Math.max(1, activeCase.claimEvaluation.defectWarnings.length + unsatisfiedCount);
  const preponderancePct = Math.round((pW / (pW + dW)) * 100);
  const meritScore = recalculateMeritScore();

  useEffect(() => {
    owlEngine.init({
      theme,
      workstation: activeWorkstation,
      caseTitle: activeCase.title,
      jurisdiction,
      evidenceCount: activeCase.evidenceList.length,
      preponderancePct,
      totalDamages,
      currencySymbol: countryInfo.currencySymbol,
      meritScore,
      isAnyModalOpen,
    });
    owlEngine.setMode(mascotMode);
    owlEngine.setRoamArea(mascotRoamArea);

    const handleOwlEvent = (evt: Event) => {
      const customEvt = evt as CustomEvent<OwlEventDetail>;
      if (customEvt.detail) {
        owlEngine.triggerEvent(customEvt.detail);
      }
    };

    window.addEventListener('suechef:owl-event', handleOwlEvent);
    return () => {
      window.removeEventListener('suechef:owl-event', handleOwlEvent);
      owlEngine.destroy();
    };
    // Mount/unmount lifecycle only (StrictMode safe)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    owlEngine.setMode(mascotMode);
  }, [mascotMode]);

  useEffect(() => {
    owlEngine.setRoamArea(mascotRoamArea);
  }, [mascotRoamArea]);

  useEffect(() => {
    owlEngine.updateContext({
      theme,
      workstation: activeWorkstation,
      caseTitle: activeCase.title,
      jurisdiction,
      evidenceCount: activeCase.evidenceList.length,
      preponderancePct,
      totalDamages,
      currencySymbol: countryInfo.currencySymbol,
      meritScore,
      isAnyModalOpen,
    });
  }, [
    theme,
    activeWorkstation,
    activeCase.title,
    activeCase.evidenceList.length,
    jurisdiction,
    preponderancePct,
    totalDamages,
    countryInfo.currencySymbol,
    meritScore,
    isAnyModalOpen,
  ]);

  return null;
};
