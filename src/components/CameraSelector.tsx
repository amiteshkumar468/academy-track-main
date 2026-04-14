"use client";

import React, { useEffect, useState } from "react";

export default function CameraSelector({
  value,
  onChange,
}: {
  value?: string;
  onChange?: (id: string) => void;
}) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selected, setSelected] = useState("");

  // 🔥 Load Cameras
  const loadDevices = async () => {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const cams = all.filter((d) => d.kind === "videoinput");

      setDevices(cams);

      const saved = localStorage.getItem("camera_id");

      if (value && cams.find((c) => c.deviceId === value)) {
        setSelected(value);
      } else if (saved && cams.find((c) => c.deviceId === saved)) {
        setSelected(saved);
        onChange?.(saved);
      } else if (cams.length > 0) {
        setSelected(cams[0].deviceId);
        onChange?.(cams[0].deviceId);
        localStorage.setItem("camera_id", cams[0].deviceId);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        // ✅ Required for labels
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch (e) {
        console.log("Permission denied");
      }

      loadDevices();
    };

    init();

    navigator.mediaDevices.addEventListener("devicechange", loadDevices);

    return () => {
      navigator.mediaDevices.removeEventListener(
        "devicechange",
        loadDevices
      );
    };
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    setSelected(id);
    localStorage.setItem("camera_id", id);
    onChange?.(id);
  };

  return (
    <div style={{ padding: 20 }}>
      <h3>Select Camera</h3>

      <select value={selected} onChange={handleChange}>
        {devices.length === 0 ? (
          <option>No Camera Found</option>
        ) : (
          devices.map((d, i) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.label || `Camera ${i + 1}`}
            </option>
          ))
        )}
      </select>
    </div>
  );
}