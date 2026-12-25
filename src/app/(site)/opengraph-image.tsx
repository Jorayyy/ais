import { ImageResponse } from "next/og";

export const alt = "AIS Hotel in Candahug, Palo, Leyte";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "#fdf8ee",
          color: "#071426",
        }}
      >
        <div style={{ display: "flex", fontSize: "24px", letterSpacing: "6px", fontWeight: 600 }}>
          CANDAHUG, PALO, LEYTE
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: "148px", fontWeight: 700, letterSpacing: "-4px", lineHeight: 1 }}>
            AIS HOTEL
          </div>
          <div style={{ display: "flex", marginTop: "28px", width: "160px", height: "8px", background: "#d9a441" }} />
          <div style={{ display: "flex", marginTop: "28px", fontSize: "32px", color: "#4f5b73" }}>
            4 minutes from Tacloban airport · Overnight and hourly rooms
          </div>
        </div>
      </div>
    ),
    size,
  );
}
