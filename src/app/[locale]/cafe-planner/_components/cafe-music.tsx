"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { VolumeControl } from "@/components/common/volume-control";
import { type SavedVolume, useStoredVolume } from "@/hooks/use-stored-volume";
import { LobbyAudio } from "@/lib/memorial-lobby/audio";
import { BgmPlayer, fetchBgmTrack } from "@/lib/memorial-lobby/bgm";
import { Storage } from "@/lib/storage";

const TRACK_ID = 26;

const VOLUME_STORAGE = new Storage<SavedVolume>("cafe-planner-volume");

export function CafeMusic() {
  const t = useTranslations();

  const { volume, changeVolume, commitVolume, toggleMuted } =
    useStoredVolume(VOLUME_STORAGE);

  const audioRef = useRef<LobbyAudio>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const audio = new LobbyAudio(0);
    const player = new BgmPlayer(audio);

    audioRef.current = audio;

    async function play() {
      try {
        const track = await fetchBgmTrack(TRACK_ID);

        if (track && !signal.aborted) {
          await player.play(track, signal);
        }
      } catch (error) {
        if (!signal.aborted) {
          console.error("Failed to play the cafe's music", error);
        }
      }
    }

    void play();

    document.addEventListener(
      "visibilitychange",
      () => audio.setSuspended(document.hidden),
      {
        signal,
      },
    );

    return () => {
      controller.abort();
      player.stop();
      audio.destroy();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioRef.current?.setVolume(volume);
  }, [
    volume,
  ]);

  return (
    <VolumeControl
      volume={volume}
      onVolumeChange={changeVolume}
      onVolumeCommit={commitVolume}
      onToggleMuted={toggleMuted}
      muteLabel={
        volume === 0
          ? t("tools.cafePlanner.firstPerson.unmute")
          : t("tools.cafePlanner.firstPerson.mute")
      }
      sliderLabel={t("tools.cafePlanner.firstPerson.volume")}
      className="border-none bg-transparent shadow-none"
    />
  );
}
