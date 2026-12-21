"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, type Variants } from "framer-motion";

const STORAGE_KEY = "hasSeenSplash";

const LETTERS = [
  { char: "D", color: "#0F172A" },
  { char: "r", color: "#0F172A" },
  { char: "a", color: "#0F172A" },
  { char: "f", color: "#0F172A" },
  { char: "t", color: "#0F172A" },
  { char: "K", color: "#1E40AF" },
  { char: "i", color: "#1E40AF" },
  { char: "t", color: "#1E40AF" },
  { char: "a", color: "#1E40AF" },
];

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
    const fadeTimer = window.setTimeout(() => setVisible(false), 1800);
    return () => window.clearTimeout(fadeTimer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="splash"
          role="status"
          aria-label="DraftKita"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#F8FAFC]"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35, ease: "easeOut" } }}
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
            transition={{ delay: 1.05, duration: 0.35 }}
          >
            <div className="h-[3px] w-48 overflow-hidden rounded-full bg-[#E2E8F0] sm:w-60">
              <motion.div
                className="h-full w-full origin-left rounded-full bg-[#1E40AF]"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 1.05, duration: 0.65, ease: "easeInOut" }}
              />
            </div>
            <p className="text-[11px] font-medium tracking-[0.22em] text-[#64748B]">
              MONITORING BIMBINGAN ARTIKEL
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
