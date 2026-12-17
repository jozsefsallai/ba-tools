import Image from "next/image";

export function GitHubMention({ username }: { username: string }) {
  return (
    <a
      href={`https://github.com/${username}`}
      target="_blank"
      rel="noopener noreferrer"
      className="group inline-flex items-center gap-1 align-bottom font-bold whitespace-nowrap text-foreground"
    >
      <Image
        src={`https://github.com/${username}.png?size=64`}
        alt=""
        width={16}
        height={16}
        className="size-4 rounded-full"
      />

      <span className="group-hover:underline">{username}</span>
    </a>
  );
}
