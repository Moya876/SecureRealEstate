"use client";
import { useState } from "react";
import { maxProfilePhotoSize } from "@/lib/validation";

export function ProfilePhotoInput() {
  const [error, setError] = useState("");
  return <>
    <label>Choose a photo<input name="photo" type="file" accept="image/jpeg,image/png" aria-describedby="profile-photo-help" required onChange={(event) => {
      const file = event.currentTarget.files?.[0];
      const message = !file ? "" : !["image/jpeg", "image/png"].includes(file.type) ? "Choose a JPG or PNG photo." : file.size > maxProfilePhotoSize ? "Choose a photo no larger than 2 MB." : "";
      event.currentTarget.setCustomValidity(message);
      setError(message);
    }} /></label>
    <p id="profile-photo-help" className="helper">JPG or PNG, up to 2 MB.</p>
    {error && <p className="form-error" role="alert">{error}</p>}
  </>;
}
