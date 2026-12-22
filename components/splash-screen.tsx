"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, type Variants } from "framer-motion";

const STORAGE_KEY = "hasSeenSplash";

const LETTERS = [
  { char: "D", color: "#1C1A16" },
  { char: "r", color: "#1C1A16" },
  { char: "a", color: "#1C1A16" },
  { char: "f", color: "#1C1A16" },
  { char: "t", color: "#1C1A16" },
  { char: "K", color: "#1D5B4A" },
  { char: "i", color: "#1D5B4A" },
  { char: "t", color: "#1D5B4A" },
  { char: "a", color: "#1D5B4A" },
];

// Tampil sekitar 2,6 detik, lalu memudar 0,4 detik.
const VISIBLE_MS = 2600;

const containerVariants: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.07, delayChildren: 0.1 },
  },
};

const letterVariants: Variants = {
  hidden: { y: 72, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: { type: "spring", stiffness: 400, damping: 12 },
  },
};

export function SplashScreen() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(STORAGE_KEY)) return;
    sessionStorage.setItem(STORAGE_KEY, "1");
    setVisible(true);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const fadeTimer = window.setTimeout(() => setVisible(false), VISIBLE_MS);
    return () => window.clearTimeout(fadeTimer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="splash"
          role="status"
          aria-label="DraftKita"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#F4F1E9]"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.4, ease: "easeOut" } }}
        >
          <motion.div
            className="flex items-end text-5xl font-bold tracking-tight sm:text-6xl"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
            {LETTERS.map((letter, index) => (
              <motion.span
                key={index}
                variants={letterVariants}
                style={{ color: letter.color }}
                className="inline-block"
              >
                {letter.char}
              </motion.span>
            ))}
          </motion.div>

          <motion.div
            className="mt-5 flex flex-col items-center gap-3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.15, duration: 0.35 }}
          >
            <div className="h-[3px] w-48 overflow-hidden rounded-full bg-[#DFDACD] sm:w-60">
              <motion.div
                className="h-full w-full origin-left rounded-full bg-[#1D5B4A]"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 1.15, duration: 0.9, ease: "easeInOut" }}
              />
            </div>
            <p className="text-[11px] font-medium tracking-[0.22em] text-[#6B655B]">
              MONITORING BIMBINGAN ARTIKEL
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
