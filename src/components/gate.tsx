"use client";

import { api } from "@/lib/api-client";
import type { PublicUser, Role } from "@/lib/types";
import { createContext, useContext, useEffect, useState } from "react";
import { Splash } from "./ui";

const UserContext = createContext<PublicUser | null>(null);

export function useUser() {
  const user = useContext(UserContext);
  if (!user) throw new Error("No hay una sesión activa");
  return user;
}

export function Gate({ role, children }: { role: Role; children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    api<{ user: PublicUser }>("/api/auth/me")
      .then((data) => {
        if (live) setUser(data.user);
      })
      .catch(() => {
        if (live) setUser(null);
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    if (user.role !== role) {
      window.location.href = user.role === "NUTRITIONIST" ? "/panel" : "/hoy";
    }
  }, [user, role]);

  if (!user || user.role !== role) return <Splash />;
  return <UserContext.Provider value={user}>{children}</UserContext.Provider>;
}
