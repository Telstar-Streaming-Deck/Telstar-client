"use client";

import React from "react";
import { FiCheckCircle, FiCircle } from "react-icons/fi";
import { useAppSelector } from "@/store";
import { WizardStep } from "@/store/wizardSlice";

interface InstallerShellProps {
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const STEPS: { id: Exclude<WizardStep, "ready">; label: string }[] = [
  { id: 1, label: "OBS" },
  { id: 2, label: "OBS Access" },
  { id: 3, label: "Scenes" },
];

export function InstallerShell({ children, footer }: InstallerShellProps) {
  const { currentStep, obsInstalled, obsAccessGranted, scenesLoaded } =
    useAppSelector((s) => s.wizard);
  const { connectionStatus } = useAppSelector((s) => s.obs);

  const completedMap: Record<Exclude<WizardStep, "ready">, boolean> = {
    1: obsInstalled,
    2: obsAccessGranted,
    3: scenesLoaded,
  };

  const completedCount =
    (obsInstalled ? 1 : 0) +
    (obsAccessGranted ? 1 : 0) +
    (scenesLoaded ? 1 : 0);
  const progressPercent =
    currentStep === "ready" ? 100 : Math.round((completedCount / 3) * 100);

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#0f0022] px-7 py-6 text-[#f8f4ff]">
      {/* Top Bar */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#380068] bg-[#18002c] shadow-[0_0_16px_rgba(136,0,255,0.25)]">
            <span className="font-display text-sm font-bold text-[#af54ff]">
              T
            </span>
          </div>
          <div>
            <h1 className="font-display text-lg font-bold tracking-wide text-[#8800ff]">
              Telstar
            </h1>
            <p className="text-xs text-[#80788c]">Desktop Setup</p>
          </div>
        </div>

        {/* Status Pill modeled on Figma Desktop - 26 */}
        <div className="flex items-center gap-2 rounded-full border border-[#380068] bg-[#18002c] px-3.5 py-1.5 text-xs">
          <span
            className={`h-2 w-2 rounded-full ${
              connectionStatus === "connected"
                ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                : connectionStatus === "connecting" ||
                    connectionStatus === "reconnecting"
                  ? "bg-amber-400"
                  : "bg-[#80788c]"
            }`}
          />
          <span className="text-[#d4c7e8]">
            {connectionStatus === "connected"
              ? "OBS Connected"
              : connectionStatus === "connecting"
                ? "Connecting OBS..."
                : connectionStatus === "reconnecting"
                  ? "Reconnecting OBS..."
                  : "OBS Not Connected"}
          </span>
        </div>
      </header>

      {/* Stepper Bar (shown during 3-step wizard) */}
      {currentStep !== "ready" && (
        <div className="mt-5 rounded-xl border border-[#380068] bg-[#18002c] p-4">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="font-medium text-[#d4c7e8]">
              Set up steps{" "}
              <span className="ml-2 text-[#80788c]">
                {completedCount} of 3 done
              </span>
            </span>
            <div className="h-1.5 w-44 overflow-hidden rounded-full bg-[#28004a]">
              <div
                className="h-full rounded-full bg-[#8800ff] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {STEPS.map((step) => {
              const isDone = completedMap[step.id];
              const isActive = currentStep === step.id;
              return (
                <div
                  key={step.id}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                    isActive
                      ? "border-[#8800ff] bg-[#28004a] text-[#f8f4ff]"
                      : isDone
                        ? "border-[#380068] bg-[#1f0039] text-[#d4c7e8]"
                        : "border-[#28004a] bg-[#0b0018] text-[#80788c]"
                  }`}
                >
                  {isDone ? (
                    <FiCheckCircle className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <FiCircle
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-[#af54ff]" : "text-[#5e546b]"
                      }`}
                    />
                  )}
                  <span className="truncate font-medium">
                    {step.id}. {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Step Card */}
      <main className="my-5 flex-1 rounded-2xl border border-[#380068] bg-[#18002c] p-6 shadow-[0_0_30px_rgba(136,0,255,0.08)]">
        {children}
      </main>

      {/* Footer Navigation */}
      {footer && (
        <footer className="flex items-center justify-between">{footer}</footer>
      )}
    </div>
  );
}
