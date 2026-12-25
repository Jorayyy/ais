import { ImageResponse } from "next/og";

export const alt = "AIS Hotel front desk and admin console";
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
          alignItems: "center",
          justifyContent: "center",
          padding: "64px",
          background: "linear-gradient(135deg, #071426 0%, #132a52 100%)",
          color: "#fdf8ee",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "18px",
            color: "#e7bc63",
            fontSize: "26px",
            fontWeight: 600,
            letterSpacing: "10px",
            textTransform: "uppercase",
          }}
        >
          Front desk &amp; operations
        </div>
        <div
          style={{
            marginTop: "26px",
            display: "flex",
            fontSize: "132px",
            fontWeight: 800,
            letterSpacing: "-4px",
            lineHeight: 1,
          }}
        >
          AIS HOTEL
        </div>
        <div
          style={{
            marginTop: "32px",
            display: "flex",
            width: "720px",
            height: "4px",
            background: "#d9a441",
          }}
        />
        <div
          style={{
            marginTop: "32px",
            display: "flex",
            fontSize: "30px",
            color: "#f0cf8a",
          }}
        >
          Room board · Folio · Shift handover · Admin console
        </div>
      </div>
    ),
    size,
  );
}
