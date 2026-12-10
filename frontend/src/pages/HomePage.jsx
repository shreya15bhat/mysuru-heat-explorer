import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Flame, MapPin } from "lucide-react";
import heroBackdrop from "../assets/hero-backdrop.jpg";
import StudyAreaVisual from "../components/StudyAreaVisual";
import { useProjectData } from "../context/DataContext";

export default function HomePage() {
  const navigate = useNavigate();
  const { boundary } = useProjectData();

  return (
    <div className="relative w-full h-full overflow-hidden flex items-center bg-[#030C1B]">
      {/* Full-bleed atmospheric backdrop: illuminated Mysuru Palace (bottom-left) & blue Earth limb + orange horizon arc (right) */}
      <img
        src={heroBackdrop}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover object-[22%_bottom] lg:object-bottom opacity-85 brightness-[0.86] contrast-[1.06]"
      />

      {/* Subtle directional night-sky vignette keeping text crisp while leaving palace glow & Earth horizon rich */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(3,12,27,0.72) 0%, rgba(3,12,27,0.38) 44%, rgba(3,12,27,0.08) 100%), linear-gradient(180deg, rgba(3,12,27,0.45) 0%, rgba(3,12,27,0.08) 58%, rgba(3,12,27,0.34) 100%)",
        }}
      />

      <div className="relative z-10 w-full max-w-[1520px] mx-auto px-6 sm:px-10 lg:px-12 py-4 sm:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-5 lg:gap-4 items-center">
          {/* Left Side — ONLY "Mysuru Heat Explorer" + Horizon Hairline Glow + Two Large Action Pills */}
          <div className="lg:col-span-5 min-w-0 space-y-5 sm:space-y-6 lg:-mt-8">
            <h1 className="text-5xl sm:text-6xl lg:text-[4.15rem] xl:text-[4.75rem] font-extrabold tracking-[-0.03em] leading-[1.01] drop-shadow-[0_4px_22px_rgba(0,0,0,0.85)]">
              <span className="block text-white">Mysuru</span>
              <span className="block bg-gradient-to-r from-[#FFAA4C] via-[#F27920] to-[#FF6A16] bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(233,113,26,0.58)]">
                Heat Explorer
              </span>
            </h1>

            {/* Signature glowing orange light-trail hairline accent matching reference horizon */}
            <div aria-hidden="true" className="relative h-[2px] w-full max-w-[440px]">
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background:
                    "linear-gradient(90deg, rgba(255,154,60,0.12) 0%, #FFE0A6 18%, #F27920 45%, rgba(233,113,26,0) 100%)",
                  boxShadow: "0 0 18px 2px rgba(242,121,32,0.75)",
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1">
              <button
                type="button"
                onClick={() => navigate("/map")}
                className="inline-flex items-center gap-2 sm:gap-2.5 px-5 sm:px-8 py-3 sm:py-4 rounded-full bg-gradient-to-r from-[#F6882B] via-[#E9711A] to-[#D4550A] hover:from-[#FF963D] hover:to-[#E26212] text-white font-semibold text-sm sm:text-lg ring-1 ring-white/25 ring-inset shadow-[0_12px_30px_rgba(233,113,26,0.48)] hover:shadow-[0_16px_38px_rgba(233,113,26,0.68)] transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFAA4C]"
              >
                <MapPin className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
                <span>Explore Map</span>
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => navigate("/map/hotspots")}
                className="inline-flex items-center gap-2 sm:gap-2.5 px-5 sm:px-8 py-3 sm:py-4 rounded-full bg-[#060E1D]/70 hover:bg-[#E9711A]/20 border-2 border-[#E9711A] hover:border-[#FF963D] text-white font-semibold text-sm sm:text-lg backdrop-blur-md shadow-[0_10px_28px_rgba(0,0,0,0.55),0_0_20px_rgba(233,113,26,0.2)] hover:shadow-[0_14px_34px_rgba(233,113,26,0.42)] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFAA4C]"
              >
                <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-[#FF963D] shrink-0" aria-hidden="true" />
                <span>Hotspot Analysis</span>
              </button>
            </div>
          </div>

          {/* Right Side — Seamless Floating Verified Mysuru Study-Area LST Raster over Earth Horizon */}
          <div className="lg:col-span-7 min-w-0">
            <StudyAreaVisual boundary={boundary} />
          </div>
        </div>
      </div>
    </div>
  );
}
