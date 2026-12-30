"use client";

import React, { useEffect, useState } from "react";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiEye,
  FiEyeOff,
  FiRefreshCw,
} from "react-icons/fi";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  configureObsAccessThunk,
  connectObsManualThunk,
} from "@/store/obsSlice";
import { setObsAccessGranted } from "@/store/wizardSlice";

export function StepObsAccess() {
  const dispatch = useAppDispatch();
  const { configuringAccess, connectionStatus, wsPort, accessError } =
    useAppSelector((s) => s.obs);
  const { obsAccessGranted } = useAppSelector((s) => s.wizard);

  const [showManual, setShowManual] = useState(false);
  const [manualPort, setManualPort] = useState(String(wsPort || 4455));
  const [manualPassword, setManualPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const runAutoConfigure = async () => {
    try {
      await dispatch(configureObsAccessThunk()).unwrap();
      dispatch(setObsAccessGranted(true));
    } catch {
      dispatch(setObsAccessGranted(false));
      setShowManual(true);
    }
  };

  useEffect(() => {
    if (!obsAccessGranted && connectionStatus === "idle") {
      dispatch(configureObsAccessThunk())
        .unwrap()
        .then(() => {
          dispatch(setObsAccessGranted(true));
        })
        .catch(() => {
          dispatch(setObsAccessGranted(false));
          setShowManual(true);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPort = Number(manualPort) || 4455;
    try {
      await dispatch(
        connectObsManualThunk({ port: parsedPort, password: manualPassword })
      ).unwrap();
      dispatch(setObsAccessGranted(true));
    } catch {
      dispatch(setObsAccessGranted(false));
    }
  };

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <div>
        <h2 className="font-display text-xl font-bold text-[#af54ff]">
          Step 2: OBS Access
        </h2>
        <p className="mt-1 text-sm text-[#a59bb5]">
          Enabling OBS WebSocket v5 so Telstar can communicate with OBS Studio
          in the background.
        </p>

        <div className="mt-5 rounded-xl border border-[#380068] bg-[#0b0018] p-4">
          {configuringAccess ? (
            <div className="flex items-center gap-3 text-sm text-[#d4c7e8]">
              <FiRefreshCw className="h-4 w-4 animate-spin text-[#a033ff]" />
              <span>
                Configuring OBS WebSocket and launching OBS minimized to tray...
              </span>
            </div>
          ) : obsAccessGranted ? (
            <div className="flex items-start gap-3">
              <FiCheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <p className="text-sm font-semibold text-[#f8f4ff]">
                  OBS Access Granted
                </p>
                <p className="mt-1 text-xs text-[#a59bb5]">
                  Connected to OBS WebSocket on{" "}
                  <code className="text-[#d4c7e8]">127.0.0.1:{wsPort}</code>.
                  OBS is running minimized to the system tray.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3">
              <FiAlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
              <div>
                <p className="text-sm font-semibold text-[#f8f4ff]">
                  Could Not Auto-Connect to OBS
                </p>
                <p className="mt-1 text-xs text-[#a59bb5]">
                  {accessError ??
                    "Use the manual fallback below or retry automatic configuration."}
                </p>
              </div>
            </div>
          )}
        </div>

        {!obsAccessGranted && !configuringAccess && (
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={runAutoConfigure}
              className="inline-flex items-center gap-2 rounded-lg bg-[#8800ff] px-3.5 py-2 text-xs font-semibold text-[#f8f4ff] transition hover:bg-[#7c00e8]"
            >
              <FiRefreshCw className="h-3.5 w-3.5" />
              Retry Auto-Configure
            </button>
            <button
              type="button"
              onClick={() => setShowManual((v) => !v)}
              className="text-xs font-medium text-[#af54ff] underline-offset-2 hover:underline"
            >
              {showManual ? "Hide Manual Setup" : "Manual Fallback"}
            </button>
          </div>
        )}

        {showManual && !obsAccessGranted && (
          <form
            onSubmit={handleManualSubmit}
            className="mt-4 space-y-3 rounded-xl border border-[#380068] bg-[#1f0039] p-4"
          >
            <p className="text-xs text-[#d4c7e8]">
              In OBS Studio, open{" "}
              <span className="font-semibold text-[#f8f4ff]">
                Tools → WebSocket Server Settings
              </span>
              , enable the server, and enter the port &amp; password below:
            </p>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-[11px] text-[#a59bb5]">
                  Port
                </label>
                <input
                  type="number"
                  value={manualPort}
                  onChange={(e) => setManualPort(e.target.value)}
                  className="w-full rounded-lg border border-[#380068] bg-[#0b0018] px-3 py-2 text-xs text-[#f8f4ff] outline-none focus:border-[#a033ff]"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] text-[#a59bb5]">
                  Server Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={manualPassword}
                    onChange={(e) => setManualPassword(e.target.value)}
                    placeholder="Enter OBS WebSocket password"
                    className="w-full rounded-lg border border-[#380068] bg-[#0b0018] px-3 py-2 pr-9 text-xs text-[#f8f4ff] placeholder-[#80788c] outline-none focus:border-[#a033ff]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-2 text-[#80788c] hover:text-[#d4c7e8]"
                  >
                    {showPassword ? (
                      <FiEyeOff className="h-4 w-4" />
                    ) : (
                      <FiEye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
            <button
              type="submit"
              disabled={configuringAccess}
              className="rounded-lg bg-[#8800ff] px-4 py-2 text-xs font-semibold text-[#f8f4ff] transition hover:bg-[#7c00e8]"
            >
              Test &amp; Connect
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
