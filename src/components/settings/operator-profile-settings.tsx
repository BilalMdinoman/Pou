"use client";

import { useWorkspace } from "@/components/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usableProfilePhoto } from "@/lib/mail-profile-photos";
import { readProfilePhoto } from "@/lib/profile-photo-file";
import { useEffect, useState, type FormEvent } from "react";

export function OperatorProfileSettings() {
  const { operator, updateOperator } = useWorkspace();
  const [name, setName] = useState(operator.name);
  const [email, setEmail] = useState(operator.email);
  const [saved, setSaved] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photo = usableProfilePhoto(operator.avatarUrl);

  useEffect(() => {
    setName(operator.name);
    setEmail(operator.email);
  }, [operator.name, operator.email]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    updateOperator({
      name: name.trim(),
      email: email.trim(),
      avatarUrl: operator.avatarUrl,
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="flex w-fit cursor-pointer items-center gap-3">
        <span className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-accent-soft text-lg font-semibold text-accent-deep">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="h-full w-full object-cover" />
          ) : (
            (name.match(/[A-Za-z0-9]/)?.[0] ?? "?").toUpperCase()
          )}
        </span>
        <span className="text-sm text-muted">Add profile photo</span>
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setPhotoError(null);
            void readProfilePhoto(file)
              .then((avatarUrl) => {
                updateOperator({
                  name: name.trim(),
                  email: email.trim(),
                  avatarUrl,
                });
              })
              .catch(() => setPhotoError("That image could not be used. Try a JPG or PNG."));
          }}
        />
      </label>
      <div className="space-y-1.5">
        <Label htmlFor="operatorName">Name</Label>
        <Input
          id="operatorName"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="operatorEmail">Email</Label>
        <Input
          id="operatorEmail"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
      </div>
      {photoError ? (
        <p className="text-sm text-[var(--pou-error)]">{photoError}</p>
      ) : null}
      <p className="text-xs text-muted">
        Name, email, and photo are this signed-in account. The photo shows in the header circle.
      </p>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm">
          Save profile
        </Button>
        {saved ? (
          <span className="text-sm text-[var(--pou-success)]">Saved</span>
        ) : null}
      </div>
    </form>
  );
}