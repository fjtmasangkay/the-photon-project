"use strict";

  const BASICS_STORAGE_KEY = "photon_basics_progress_v1";

  const BASICS_MODULES = [
    { key: "glassware", label: "Glassware",  title: "Glassware & Meniscus",  live: true,  clearTarget: 3 },
    { key: "safety",    label: "Safety",     title: "Safety & Waste",        live: false, clearTarget: 3 },
    { key: "sds",       label: "SDS",        title: "SDS Detective",         live: false, clearTarget: 3 },
    { key: "equipment", label: "Equipment",  title: "Balance & Pipette",     live: false, clearTarget: 3 },
    { key: "stats",     label: "Stats",      title: "Stats & QC",            live: false, clearTarget: 3 },
    { key: "notebook",  label: "Notebook",   title: "Lab Notebook",          live: false, clearTarget: 3 }
  ];

  const GLASSWARE_SPECS = [
    {
      kind: "burette",
      title: "Class A Burette (50 mL)",
      readsDown: true,
      min: 0,
      max: 50,
      minorStep: 0.1,
      majorStep: 1.0,
      halfStep: 0.5,
      viewHalfSpan: 1.5,
      decimals: 2,
      tolExact: 0.03,
      tolClose: 0.06,
      unit: "mL",
      hint: "Burettes read downward (0 at the top). Read the bottom of the meniscus and estimate one digit past the 0.1 mL tick (2 decimal places).",
      why: "A 50 mL Class A burette has 0.1 mL graduations, so you always interpolate to ±0.01 mL (2 decimals, including trailing zeros)."
    },
    {
      kind: "cylinder",
      title: "Graduated Cylinder (10 mL)",
      readsDown: false,
      min: 0,
      max: 10,
      minorStep: 0.1,
      majorStep: 1.0,
      halfStep: 0.5,
      viewHalfSpan: 1.4,
      decimals: 2,
      tolExact: 0.03,
      tolClose: 0.06,
      unit: "mL",
      hint: "This 10 mL cylinder reads upward with 0.1 mL ticks. Read the bottom of the meniscus to 2 decimal places.",
      why: "A 10 mL graduated cylinder with 0.1 mL ticks requires estimating the hundredths digit (e.g., 6.40 mL, not 6.4 mL)."
    },
    {
      kind: "cylinder",
      title: "Graduated Cylinder (50 mL)",
      readsDown: false,
      min: 0,
      max: 50,
      minorStep: 1.0,
      majorStep: 10.0,
      halfStep: 5.0,
      viewHalfSpan: 11,
      decimals: 1,
      tolExact: 0.3,
      tolClose: 0.6,
      unit: "mL",
      hint: "This 50 mL cylinder reads upward with 1 mL ticks. Estimate the tenths digit (1 decimal place).",
      why: "With 1 mL graduations, always report to the nearest 0.1 mL (e.g., 28.0 mL, not 28 mL)."
    },
    {
      kind: "cylinder",
      title: "Graduated Cylinder (100 mL)",
      readsDown: false,
      min: 0,
      max: 100,
      minorStep: 1.0,
      majorStep: 10.0,
      halfStep: 5.0,
      viewHalfSpan: 11,
      decimals: 1,
      tolExact: 0.3,
      tolClose: 0.6,
      unit: "mL",
      hint: "This 100 mL cylinder reads upward with 1 mL ticks. Align at eye level and report 1 decimal place.",
      why: "Read the bottom of the concave meniscus at eye level and interpolate one uncertain digit (tenths) beyond the 1 mL scale."
    }
  ];
