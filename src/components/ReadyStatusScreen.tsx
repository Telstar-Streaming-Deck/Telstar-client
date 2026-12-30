"use client";

import React from "react";
import { FiMinimize2, FiMonitor } from "react-icons/fi";
import { useAppSelector } from "@/store";
import { tauriMinimizeToTray } from "@/lib/tauri";

export function ReadyStatusScreen() {
  const { connectionStatus, scenes, sceneCollection } = useAppSelector(
    (s) => s.obs
  );

  const isOnline = connectionStatus === "connected";

  return (
    <div className="flex h-full flex-col justify-between gap-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#af54ff]">
          OBS Ready / Listening
        </h2>
        <p className="mt-1 text-sm text-[#a59bb5]">
          Telstar is running in the background and keeping OBS Studio active.
        </p>

        {/* Status Card modeled on Figma Desktop - 26 DESKTOP CLIENT card */}
        <div className="mt-6 rounded-xl border border-[#380068] bg-[#0b0018] p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-[#80788c] uppercase">
              DESKTOP CLIENT
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isOnline
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "bg-amber-500/15 text-amber-300"
              }`}
            >
              {isOnline ? "ONLINE" : "RECONNECTING"}
            </span>
          </div>

          <p
            className={`mt-2 text-lg font-semibold ${
              isOnline ? "text-emerald-400" : "text-amber-300"
            }`}
          >
            {isOnline ? "Connected" : "Reconnecting to OBS..."}
          </p>
          <p className="mt-0.5 text-xs text-[#a59bb5]">
            {isOnline
              ? "OBS connection established — Watchdog active (minimized to tray)"
              : "Watchdog is relaunching OBS Studio in the background"}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#28004a] pt-4 text-xs">
            <div>
              <span className="block text-[11px] text-[#80788c] uppercase">
                Scene Collection
              </span>
              <span className="mt-0.5 block font-medium text-[#f8f4ff]">
                {sceneCollection ?? "Default"}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[#80788c] uppercase">
                Detected Scenes
              </span>
              <span className="mt-0.5 block font-medium text-[#f8f4ff]">
                {scenes.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-[#80788c]">
          <FiMonitor className="h-4 w-4 text-[#a033ff]" />
          <span>System tray icon active</span>
        </div>

        <button
          type="button"
          onClick={() => tauriMinimizeToTray()}
          className="inline-flex items-center gap-2 rounded-lg border border-[#380068] bg-[#28004a] px-4 py-2 text-xs font-semibold text-[#f8f4ff] transition hover:border-[#603386] hover:bg-[#33005f]"
        >
          <FiMinimize2 className="h-3.5 w-3.5" />
          Minimize to Tray
        </button>
      </div>
    </div>
  );
}
