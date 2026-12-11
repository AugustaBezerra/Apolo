"use client";

import React from "react";
import styles from "./ChristmasOverlay.module.css";

interface ChristmasOverlayProps {
  enabled: boolean;
}

const SNOWFLAKES = [
  { left: "3%", size: 11, duration: 11, delay: 0, char: "❄" },
  { left: "8%", size: 8, duration: 14, delay: 2, char: "•" },
  { left: "13%", size: 13, duration: 12, delay: 4, char: "❅" },
  { left: "18%", size: 7, duration: 15, delay: 1, char: "•" },
  { left: "24%", size: 12, duration: 10, delay: 5, char: "❄" },
  { left: "29%", size: 9, duration: 13, delay: 3, char: "❆" },
  { left: "35%", size: 7, duration: 16, delay: 0.5, char: "•" },
  { left: "41%", size: 12, duration: 11.5, delay: 6, char: "❄" },
  { left: "47%", size: 8, duration: 14.5, delay: 2.5, char: "•" },
  { left: "53%", size: 13, duration: 12.5, delay: 1.5, char: "❅" },
  { left: "59%", size: 9, duration: 15, delay: 4.5, char: "❄" },
  { left: "65%", size: 7, duration: 13, delay: 0.8, char: "•" },
  { left: "71%", size: 12, duration: 11, delay: 3.5, char: "❆" },
  { left: "77%", size: 8, duration: 14, delay: 5.5, char: "•" },
  { left: "83%", size: 13, duration: 12, delay: 2.2, char: "❄" },
  { left: "89%", size: 9, duration: 15.5, delay: 4.2, char: "❅" },
  { left: "94%", size: 7, duration: 13.5, delay: 1.2, char: "•" },
  { left: "97%", size: 11, duration: 10.5, delay: 6.5, char: "❄" },
];

const BULB_CLASSES = [
  styles.bulbRed,
  styles.bulbGreen,
  styles.bulbGold,
  styles.bulbBlue,
];

export function SantaHat() {
  return (
    <svg
      viewBox="0 0 64 64"
      className={styles.santaHat}
      aria-hidden="true"
    >
      {/* Corpo vermelho do gorro */}
      <path
        d="M12 42 C14 20, 32 8, 52 18 C46 24, 42 32, 44 42 Z"
        fill="#DC2626"
      />
      {/* Pompom branco */}
      <circle cx="53" cy="19" r="6" fill="#FFFFFF" />
      {/* Faixa branca peluda */}
      <rect x="8" y="38" width="40" height="10" rx="5" fill="#FFFFFF" />
    </svg>
  );
}

export function SnowCap() {
  return (
    <svg
      viewBox="0 0 1000 24"
      preserveAspectRatio="none"
      className={styles.snowCapSvg}
      aria-hidden="true"
    >
      <path
        d="M0,24 L0,14 Q35,2 75,12 Q115,20 155,9 Q200,0 245,12 Q290,22 335,10 Q380,2 425,13 Q470,21 515,8 Q560,1 605,12 Q650,20 695,9 Q740,2 785,12 Q830,21 875,10 Q920,2 965,12 Q985,17 1000,14 L1000,24 Z"
        fill="#F8FAFC"
      />
    </svg>
  );
}

export default function ChristmasOverlay({ enabled }: ChristmasOverlayProps) {
  if (!enabled) return null;

  return (
    <>
      {/* Pisca-pisca discreto no topo */}
      <div className={styles.lightsBar} aria-hidden="true">
        {Array.from({ length: 24 }).map((_, idx) => (
          <span
            key={idx}
            className={`${styles.lightBulb} ${BULB_CLASSES[idx % BULB_CLASSES.length]}`}
          />
        ))}
      </div>

      {/* Trenó do Papai Noel cruzando a tela */}
      <div className={styles.sleighTrack} aria-hidden="true">
        🦌🛷🎅✨
      </div>

      {/* Neve caindo */}
      <div className={styles.christmasContainer} aria-hidden="true">
        {SNOWFLAKES.map((flake, i) => (
          <span
            key={i}
            className={styles.snowflake}
            style={{
              left: flake.left,
              fontSize: `${flake.size}px`,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
            }}
          >
            {flake.char}
          </span>
        ))}
      </div>
    </>
  );
}
