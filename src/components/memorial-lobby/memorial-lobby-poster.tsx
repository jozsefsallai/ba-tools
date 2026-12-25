import { useState } from "react";
import { buildLobbyStillUrl, buildStudentPortraitUrlFromId } from "@/lib/url";

type MemorialLobbyPosterProps = {
  studentId: string;
};

export function MemorialLobbyPoster({ studentId }: MemorialLobbyPosterProps) {
  const [stillFailed, setStillFailed] = useState(false);

  return (
    <img
      src={
        stillFailed
          ? buildStudentPortraitUrlFromId(studentId)
          : buildLobbyStillUrl(studentId)
      }
      alt=""
      aria-hidden
      onError={() => setStillFailed(true)}
      className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-md"
    />
  );
}
