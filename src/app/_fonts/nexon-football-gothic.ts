import localFont from "next/font/local";

const nexonFootballGothic = localFont({
  src: [
    {
      path: "./nexon-football-gothic/NEXON-Football-Gothic-L.otf",
      weight: "300",
    },
    {
      path: "./nexon-football-gothic/NEXON-Football-Gothic-B.otf",
      weight: "700",
    },
  ],
  variable: "--font-nexon-football-gothic",
});

export default nexonFootballGothic;
