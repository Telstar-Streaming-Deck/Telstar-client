"use client";

import React, { useEffect } from "react";
import { InstallerShell } from "@/components/InstallerShell";
import { StepObsInstall } from "@/components/StepObsInstall";
import { StepObsAccess } from "@/components/StepObsAccess";
import { StepScenes } from "@/components/StepScenes";
import { ReadyStatusScreen } from "@/components/ReadyStatusScreen";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  setConnectionStatus,
  fetchObsScenesThunk,
} from "@/store/obsSlice";
import {
  setObsAccessGranted,
  setObsInstalled,
  setScenesLoaded,
  setStep,
} from "@/store/wizardSlice";
import {
  tauriCompleteSetup,
  tauriGetInitState,
  tauriListenStatusChanged,
} from "@/lib/tauri";

export default function HomePage() {
  const dispatch = useAppDispatch();
  const { currentStep, obsInstalled, obsAccessGranted, scenesLoaded } =
    useAppSelector((s) => s.wizard);

  useEffect(() => {
    let unlisten: (() => void) | undefined;

    tauriListenStatusChanged((status) => {
      dispatch(setConnectionStatus(status));
    }).then((fn) => {
      unlisten = fn;
    });

    tauriGetInitState().then((init) => {
      if (init.setup_completed) {
        dispatch(setObsInstalled(true));
        dispatch(setObsAccessGranted(true));
        dispatch(setScenesLoaded(true));
        dispatch(setStep("ready"));
        dispatch(fetchObsScenesThunk());
      }
    });

    return () => {
      if (unlisten) unlisten();
    };
  }, [dispatch]);

  const handleFinish = async () => {
    await tauriCompleteSetup();
    dispatch(setStep("ready"));
  };

  const renderFooter = () => {
    if (currentStep === "ready") return null;

    return (
      <>
        <button
          type="button"
          disabled={currentStep === 1}
          onClick={() => dispatch(setStep((currentStep - 1) as 1 | 2))}
          className="rounded-lg border border-[#380068] bg-[#1f0039] px-4 py-2 text-sm font-medium text-[#d4c7e8] transition hover:bg-[#28004a] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Back
        </button>

        {currentStep === 1 && (
          <button
            type="button"
            disabled={!obsInstalled}
            onClick={() => dispatch(setStep(2))}
            className="rounded-lg bg-[#8800ff] px-5 py-2 text-sm font-semibold text-[#f8f4ff] transition hover:bg-[#7c00e8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        )}

        {currentStep === 2 && (
          <button
            type="button"
            disabled={!obsAccessGranted}
            onClick={() => dispatch(setStep(3))}
            className="rounded-lg bg-[#8800ff] px-5 py-2 text-sm font-semibold text-[#f8f4ff] transition hover:bg-[#7c00e8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        )}

        {currentStep === 3 && (
          <button
            type="button"
            disabled={!scenesLoaded}
            onClick={handleFinish}
            className="rounded-lg bg-[#8800ff] px-5 py-2 text-sm font-semibold text-[#f8f4ff] transition hover:bg-[#7c00e8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Finish
          </button>
        )}
      </>
    );
  };

  return (
    <InstallerShell footer={renderFooter()}>
      {currentStep === 1 && <StepObsInstall />}
      {currentStep === 2 && <StepObsAccess />}
      {currentStep === 3 && <StepScenes />}
      {currentStep === "ready" && <ReadyStatusScreen />}
    </InstallerShell>
  );
}
