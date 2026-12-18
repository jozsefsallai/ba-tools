import { renderMemorialLobbyStill } from "@/lib/memorial-lobby/still";
import { fetchMemorialLobby } from "@/lib/student-spine";

type RenderStillOptions = {
  studentId: string;
  width: number;
  height: number;
  seconds: number;
  quality: number;
};

async function renderLobbyStill({ studentId, ...size }: RenderStillOptions) {
  const manifest = await fetchMemorialLobby(studentId);
  const lobby = manifest?.lobbies[0];

  if (!lobby) {
    return null;
  }

  const blob = await renderMemorialLobbyStill({
    lobby,
    ...size,
  });

  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

Object.assign(window, {
  renderLobbyStill,
});
