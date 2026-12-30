"use client";

import React, { useEffect } from "react";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiDownload,
  FiFolder,
  FiRefreshCw,
} from "react-icons/fi";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  appendInstallLog,
  detectObsThunk,
  installObsWingetThunk,
  validateObsPathThunk,
} from "@/store/obsSlice";
import { setObsInstalled, setWizardError } from "@/store/wizardSlice";
import { tauriBrowseObsExe, tauriListenInstallProgress } from "@/lib/tauri";

export function StepObsInstall() {
  const dispatch = useAppDispatch();
  const { obsPath, detecting, installing, installLogs } = useAppSelector(
    (s) => s.obs
  );
  const { obsInstalled, error } = useAppSelector((s) => s.wizard);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    tauriListenInstallProgress((line) => {
      dispatch(appendInstallLog(line));
    }).then((fn) => {
      unlisten = fn;
    });

    dispatch(detectObsThunk())
      .unwrap()
      .then((res) => {
        dispatch(setObsInstalled(res.found));
      })
      .catch((err) => {
        dispatch(setWizardError(String(err)));
      });

    return () => {
      if (unlisten) unlisten();
    };
  }, [dispatch]);

  const handleInstall = async () => {
    dispatch(setWizardError(null));
    try {
      const res = await dispatch(installObsWingetThunk()).unwrap();
      dispatch(setObsInstalled(res.found));
      if (!res.found) {
        dispatch(
          setWizardError(
            "Installation finished, but obs64.exe was not detected automatically. Use Browse to locate it."
          )
        );
      }
    } catch (err) {
      dispatch(setWizardError(String(err)));
    }
  };

  const handleBrowse = async () => {
    dispatch(setWizardError(null));
    const selected = await tauriBrowseObsExe();
    if (!selected) return;
    try {
      const res = await dispatch(validateObsPathThunk(selected)).unwrap();
      dispatch(setObsInstalled(res.found));
    } catch (err) {
      dispatch(setWizardError(String(err)));
    }
  };

  const handleRecheck = async () => {
    dispatch(setWizardError(null));
    const res = await dispatch(detectObsThunk()).unwrap();
    dispatch(setObsInstalled(res.found));
  };

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <div>
        <h2 className="font-display text-xl font-bold text-[#af54ff]">
          Step 1: OBS Studio
        </h2>
        <p className="mt-1 text-sm text-[#a59bb5]">
          Telstar checks for an existing OBS Studio installation on your PC.
        </p>

        <div className="mt-5 rounded-xl border border-[#380068] bg-[#0b0018] p-4">
          {detecting ? (
            <div className="flex items-center gap-3 text-sm text-[#d4c7e8]">
              <FiRefreshCw className="h-4 w-4 animate-spin text-[#a033ff]" />
              <span>Scanning for OBS Studio...</span>
            </div>
          ) : obsInstalled && obsPath ? (
            <div className="flex items-start gap-3">
              <FiCheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#f8f4ff]">
                  OBS Studio Detected
                </p>
                <p className="mt-1 break-all text-xs text-[#a59bb5]">
                  {obsPath}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3">
              <FiAlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <p className="text-sm font-semibold text-[#f8f4ff]">
                  OBS Studio Not Found
                </p>
                <p className="mt-1 text-xs text-[#a59bb5]">
                  Install OBS Studio automatically using Windows Package Manager
                  (winget), or browse for an existing{" "}
                  <code className="text-[#d4c7e8]">obs64.exe</code>.
                </p>
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-red-500/40 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        {installLogs.length > 0 && (
          <div className="mt-3 max-h-28 overflow-y-auto rounded-lg border border-[#28004a] bg-[#06000e] p-3 font-mono text-[11px] text-[#a59bb5]">
            {installLogs.map((line, i) => (
              <div key={i} className="truncate">
                {line}
              </div>
            ))}
          </div>
        )}
      </div>

      {!obsInstalled && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={installing || detecting}
            onClick={handleInstall}
            className="inline-flex items-center gap-2 rounded-lg bg-[#8800ff] px-4 py-2.5 text-sm font-semibold text-[#f8f4ff] transition hover:bg-[#7c00e8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FiDownload className="h-4 w-4" />
            {installing ? "Installing OBS..." : "Install OBS"}
          </button>

          <button
            type="button"
            disabled={installing}
            onClick={handleBrowse}
            className="inline-flex items-center gap-2 rounded-lg border border-[#380068] bg-[#28004a] px-4 py-2.5 text-sm font-medium text-[#d4c7e8] transition hover:border-[#603386] hover:bg-[#33005f] disabled:opacity-50"
          >
            <FiFolder className="h-4 w-4" />
            Browse for obs64.exe
          </button>

          <button
            type="button"
            disabled={installing || detecting}
            onClick={handleRecheck}
            className="inline-flex items-center gap-2 rounded-lg border border-[#380068] bg-[#1f0039] px-3.5 py-2.5 text-sm font-medium text-[#a59bb5] transition hover:text-[#f8f4ff] disabled:opacity-50"
          >
            <FiRefreshCw className="h-4 w-4" />
            Re-check
          </button>
        </div>
      )}
    </div>
  );
}
