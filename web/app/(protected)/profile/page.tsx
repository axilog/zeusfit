"use client";

import { useAuth } from "@/components/auth-guard";
import { ClientProfile } from "@/components/profile/client-profile";
import { TrainerProfile } from "@/components/profile/trainer-profile";
import { AdminProfile } from "@/components/profile/admin-profile";

export default function ProfilePage() {
  const { role } = useAuth();

  switch (role) {
    case "superadmin":
    case "admin":
      return <AdminProfile />;
    case "trainer":
      return <TrainerProfile />;
    default:
      return <ClientProfile />;
  }
}
