"use client";

import { ensureProductionStorage } from "@/lib/production-storage";
import { useEffect } from "react";

export function ProductionPurge() {
  useEffect(() => {
    ensureProductionStorage();
    if (localStorage.getItem("pou-sender-photos-purge-v3") !== "1") {
      localStorage.removeItem("pou-sender-photos-v1");
      localStorage.setItem("pou-sender-photos-purge-v3", "1");
    }
    if (localStorage.getItem("pou-mail-full-sync-reset-v1") !== "1") {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith("pou-mail-full-sync-done-v1:")) {
          localStorage.removeItem(key);
        }
      }
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith("pou-mail-sync-cursors-v2:")) {
          localStorage.removeItem(key);
        }
      }
      localStorage.setItem("pou-mail-full-sync-reset-v1", "1");
    }
  }, []);
  return null;
}