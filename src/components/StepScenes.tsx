"use client";

import React, { useEffect } from "react";
import { FiLayers, FiRefreshCw } from "react-icons/fi";
import { useAppDispatch, useAppSelector } from "@/store";
import { fetchObsScenesThunk } from "@/store/obsSlice";
import { setScenesLoaded, setWizardError } from "@/store/wizardSlice";

export function StepScenes() {
  const dispatch = useAppDispatch();
  const { scenes, sceneCollection, currentProgramScene, loadingScenes } =
    useAppSelector((s) => s.obs);
  const { error } = useAppSelector((s) => s.wizard);

  const loadScenes = async () => {
    dispatch(setWizardError(null));
    try {
      await dispatch(fetchObsScenesThunk()).unwrap();
      dispatch(setScenesLoaded(true));
    } catch (err) {
      dispatch(setWizardError(String(err)));
    }
  };

  useEffect(() => {
    loadScenes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <div>
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[#af54ff]">
              Step 3: Scenes
            </h2>
            <p className="mt-1 text-sm text-[#a59bb5]">
              Existing scenes detected from your active OBS collection
              {sceneCollection ? ` (${sceneCollection})` : ""}.
            </p>
          </div>

          <button
            type="button"
            disabled={loadingScenes}
            onClick={loadScenes}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#380068] bg-[#28004a] px-3 py-1.5 text-xs font-medium text-[#d4c7e8] transition hover:border-[#603386] hover:bg-[#33005f] disabled:opacity-50"
          >
            <FiRefreshCw
              className={`h-3.5 w-3.5 ${loadingScenes ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-red-500/40 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        <div className="mt-4 max-h-52 space-y-2 overflow-y-auto pr-1">
          {loadingScenes ? (
            <div className="rounded-xl border border-[#380068] bg-[#0b0018] p-4 text-sm text-[#a59bb5]">
              Loading scenes from OBS...
            </div>
          ) : scenes.length === 0 ? (
            <div className="rounded-xl border border-[#380068] bg-[#0b0018] p-4 text-sm text-[#a59bb5]">
              No scenes found in the current OBS collection.
            </div>
          ) : (
            scenes.map((sceneName) => {
              const isCurrent = sceneName === currentProgramScene;
              return (
                <div
                  key={sceneName}
                  className="flex items-center justify-between rounded-xl border border-[#380068] bg-[#0b0018] px-4 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <FiLayers className="h-4 w-4 text-[#a033ff]" />
                    <span className="text-sm font-medium text-[#f8f4ff]">
                      {sceneName}
                    </span>
                  </div>
                  {isCurrent && (
                    <span className="rounded-full border border-[#603386] bg-[#28004a] px-2.5 py-0.5 text-[11px] font-medium text-[#d4c7e8]">
                      Active
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
