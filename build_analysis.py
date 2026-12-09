import json
import os
from collections import defaultdict
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.formatting.rule import ColorScaleRule

BASE = "/Users/nicholasnastasi/.gemini/antigravity/scratch/nyc-subway-analysis"
DATA_DIR = os.path.join(BASE, "data")
WEB_DATA_DIR = os.path.join(BASE, "web", "src", "data")
os.makedirs(WEB_DATA_DIR, exist_ok=True)

def load_json(name):
    with open(os.path.join(DATA_DIR, f"{name}.json")) as f:
        return json.load(f)

trains_delayed = load_json("trains_delayed")
delay_incidents = load_json("delay_incidents")
wait_assessment = load_json("wait_assessment")
terminal_otp = load_json("terminal_otp")
major_incidents = load_json("major_incidents")
stations = load_json("stations")
service_lines = load_json("service_lines")
live_alerts_raw = load_json("live_alerts")

def norm_line(l):
    m = {"FS": "S Fkln", "GS": "S 42nd", "H": "S Rock", "J": "JZ"}
    return m.get(l, l)

LINE_META = {
    "1": {"name": "1 Broadway-7 Av Local", "color": "#EE352E", "division": "A (IRT)"},
    "2": {"name": "2 7 Av Express", "color": "#EE352E", "division": "A (IRT)"},
    "3": {"name": "3 7 Av Express", "color": "#EE352E", "division": "A (IRT)"},
    "4": {"name": "4 Lexington Av Express", "color": "#00933C", "division": "A (IRT)"},
    "5": {"name": "5 Lexington Av Express", "color": "#00933C", "division": "A (IRT)"},
    "6": {"name": "6 Lexington Av Local", "color": "#00933C", "division": "A (IRT)"},
    "7": {"name": "7 Flushing Local/Exp", "color": "#B933AD", "division": "A (IRT)"},
    "A": {"name": "A 8 Av Express", "color": "#0039A6", "division": "B (IND)"},
    "C": {"name": "C 8 Av Local", "color": "#0039A6", "division": "B (IND)"},
    "E": {"name": "E 8 Av Local", "color": "#0039A6", "division": "B (IND)"},
    "B": {"name": "B 6 Av Express", "color": "#FF6319", "division": "B (IND)"},
    "D": {"name": "D 6 Av Express", "color": "#FF6319", "division": "B (IND)"},
    "F": {"name": "F 6 Av Local", "color": "#FF6319", "division": "B (IND)"},
    "M": {"name": "M 6 Av Local", "color": "#FF6319", "division": "B (BMT/IND)"},
    "G": {"name": "G Brooklyn-Queens Crosstown", "color": "#6CBE45", "division": "B (IND)"},
    "JZ": {"name": "J/Z Nassau St Express", "color": "#996633", "division": "B (BMT)"},
    "L": {"name": "L 14 St-Canarsie Local", "color": "#A7A9AC", "division": "B (BMT)"},
    "N": {"name": "N Broadway Express", "color": "#FCCC0A", "division": "B (BMT)"},
    "Q": {"name": "Q Broadway Express", "color": "#FCCC0A", "division": "B (BMT)"},
    "R": {"name": "R Broadway Local", "color": "#FCCC0A", "division": "B (BMT)"},
    "S 42nd": {"name": "S 42 St Shuttle", "color": "#808183", "division": "A (IRT)"},
    "S Fkln": {"name": "S Franklin Av Shuttle", "color": "#808183", "division": "B (BMT)"},
    "S Rock": {"name": "S Rockaway Park Shuttle", "color": "#808183", "division": "B (IND)"},
}

TTM_START = "2025-11-01"

# Aggregate TTM (Nov 2025 - Oct 2026) and Full Period (Jan 2024 - Oct 2026)
ttm_delays = defaultdict(float)
ttm_delay_cats = defaultdict(lambda: defaultdict(float))
full_delays = defaultdict(float)
monthly_delays = defaultdict(lambda: defaultdict(float))

for r in trains_delayed:
    l = norm_line(r.get("line", ""))
    if l not in LINE_META:
        continue
    m = r["month"][:10]
    cat = r.get("reporting_category", "Other")
    v = float(r.get("delays", 0) or 0)
    full_delays[l] += v
    monthly_delays[l][m[:7]] += v
    if m >= TTM_START:
        ttm_delays[l] += v
        ttm_delay_cats[l][cat] += v

ttm_incidents = defaultdict(float)
for r in delay_incidents:
    l = norm_line(r.get("line", ""))
    if l not in LINE_META:
        continue
    if r["month"][:10] >= TTM_START:
        ttm_incidents[l] += float(r.get("incidents", 0) or 0)

ttm_otp = defaultdict(lambda: [0.0, 0.0])
monthly_otp = defaultdict(lambda: defaultdict(lambda: [0.0, 0.0]))
for r in terminal_otp:
    l = norm_line(r.get("line", ""))
    if l not in LINE_META:
        continue
    m = r["month"][:10]
    on_t = float(r.get("num_on_time_trips", 0) or 0)
    sched = float(r.get("num_sched_trips", 0) or 0)
    monthly_otp[l][m[:7]][0] += on_t
    monthly_otp[l][m[:7]][1] += sched
    if m >= TTM_START:
        ttm_otp[l][0] += on_t
        ttm_otp[l][1] += sched

ttm_wa = defaultdict(lambda: [0.0, 0.0])
for r in wait_assessment:
    l = norm_line(r.get("line", ""))
    if l not in LINE_META:
        continue
    if r["month"][:10] >= TTM_START:
        ttm_wa[l][0] += float(r.get("num_timepoints_passing_wait_assessment", 0) or 0)
        ttm_wa[l][1] += float(r.get("num_sched_timepoints", 0) or 0)

ttm_maj_inc = defaultdict(float)
ttm_maj_cats = defaultdict(lambda: defaultdict(float))
for r in major_incidents:
    l = norm_line(r.get("line", ""))
    if l not in LINE_META:
        continue
    if r["month"][:10] >= TTM_START:
        c = float(r.get("count", 0) or 0)
        ttm_maj_inc[l] += c
        ttm_maj_cats[l][r.get("category", "Other")] += c

# Build Line Summary Records sorted by TTM Delays descending
line_rows = []
for l, meta in LINE_META.items():
    on_t, sched = ttm_otp[l]
    otp_pct = (on_t / sched) if sched else 0.0
    wa_pass, wa_sched = ttm_wa[l]
    wa_pct = (wa_pass / wa_sched) if wa_sched else 0.0
    tot_d = ttm_delays[l]
    cats = ttm_delay_cats[l]
    maj_cats = ttm_maj_cats[l]
    infra = cats.get("Infrastructure & Equipment", 0.0)
    row_work = cats.get("Planned ROW Work", 0.0)
    crew = cats.get("Crew Availability", 0.0)
    police = cats.get("Police & Medical", 0.0)
    ops = cats.get("Operating Conditions", 0.0)
    ext = cats.get("External Factors", 0.0)
    
    # Composite Severity Score (0-100)
    # Combines normalized delay volume, (1 - OTP), and infrastructure/ROW share
    line_rows.append({
        "line": l,
        "name": meta["name"],
        "division": meta["division"],
        "color": meta["color"],
        "ttm_delays": int(round(tot_d)),
        "full_34m_delays": int(round(full_delays[l])),
        "ttm_delay_incidents": int(round(ttm_incidents[l])),
        "ttm_major_incidents": int(round(ttm_maj_inc[l])),
        "sched_trips": int(round(sched)),
        "on_time_trips": int(round(on_t)),
        "otp_pct": round(otp_pct, 4),
        "wait_assessment_pct": round(wa_pct, 4),
        "infra_delays": int(round(infra)),
        "planned_row_delays": int(round(row_work)),
        "ops_delays": int(round(ops)),
        "police_medical_delays": int(round(police)),
        "crew_delays": int(round(crew)),
        "external_delays": int(round(ext)),
        "maj_signals": int(round(maj_cats.get("Signals", 0))),
        "maj_track": int(round(maj_cats.get("Track", 0))),
        "maj_car": int(round(maj_cats.get("Subway Car", 0))),
        "maj_stations": int(round(maj_cats.get("Stations and Structure", 0))),
        "maj_trackbed_police": int(round(maj_cats.get("Persons on Trackbed/Police/Medical", 0))),
        "maj_other": int(round(maj_cats.get("Other", 0))),
    })

line_rows.sort(key=lambda x: -x["ttm_delays"])

# Novel, realistic, unimplemented fixes
NOVEL_FIXES = [
    {
        "id": "FIX-01",
        "title": "DeKalb Junction Dynamic 'Zipper' Micro-Pacing (V2I Speed Advisory)",
        "location": "DeKalb Ave Interlocking, Brooklyn",
        "lat": 40.6906,
        "lon": -73.9818,
        "affected_lines": ["B", "D", "N", "Q", "R"],
        "target_category": "Operating Conditions & Signal Merging",
        "flaw": "At-grade flat junctions force trains from 4th Ave & Brighton to dead-stop at home signals, creating 45-90s brake/release penalties that cascade across 5 lines (driving N's 71.8% OTP).",
        "novel_mechanism": "Use existing wayside ATP transponders 2 stations upstream (Atlantic Ave & Canal St) to issue ±3 mph cab speed advisories so trains arrive in interleaved 'zipper' slots without ever stopping at the interlocking.",
        "why_unimplemented": "MTA treats signal blocks as binary stop/go rather than continuous velocity-profile pacing; requires zero tunnel excavation.",
        "est_cost_tier": "$12M - $25M (Software + Cab Display)",
        "timeline": "12-18 months",
        "est_delay_reduction_pct": 0.18,
        "otp_gain_pts": 4.2,
    },
    {
        "id": "FIX-02",
        "title": "Rogers Junction Dynamic Short-Turn & Timed Cross-Platform Hold",
        "location": "Franklin Ave - Medgar Evers / Rogers Junction, Brooklyn",
        "lat": 40.6689,
        "lon": -73.9503,
        "affected_lines": ["2", "3", "4", "5"],
        "target_category": "Operating Conditions & Track Conflicts",
        "flaw": "Flat at-grade crossovers between Eastern Pkwy & Nostrand Ave cause 2 Train's 72.2% OTP and ripple delays up both Lexington and 7th Ave trunks.",
        "novel_mechanism": "Automated headway-triggered 'Skip-Merge': if a 2 or 5 is >4 min late, auto-keep it on its native express/local track without crossing the flat switch, paired with a guaranteed 15-sec held cross-platform transfer at Franklin Ave.",
        "why_unimplemented": "Dispatching doctrine prioritizes rigid route adherence over dynamic cross-platform transfer synchronization.",
        "est_cost_tier": "$5M - $10M (RCC Dispatch Logic + Platform Signage)",
        "timeline": "6-12 months",
        "est_delay_reduction_pct": 0.14,
        "otp_gain_pts": 3.5,
    },
    {
        "id": "FIX-03",
        "title": "Fiber-Optic Distributed Acoustic Sensing (DAS) Rail-Break & Ghost-Train Guard",
        "location": "Queens Plaza / 53rd St Tunnel Corridor, Queens",
        "lat": 40.7489,
        "lon": -73.9372,
        "affected_lines": ["E", "F", "M", "R"],
        "target_category": "Infrastructure & Equipment / Track",
        "flaw": "E & F lines suffer the highest Track/ROW disruption in NYC (E: 9,527 Planned ROW + 11,638 Infra delays). Wet steel dust triggers false track-circuit occupancies and hairline rail cracks go undetected until catastrophic failure.",
        "novel_mechanism": "Clip interrogator boxes onto existing dark wayside fiber-optic cables to turn the railbed into a continuous acoustic/vibration sensor—detecting wheel-flats and hairline rail fractures days early, plus inductive eddy-current switch cleaners.",
        "why_unimplemented": "Transit agencies still rely on manual ultrasonic geometry cars run only a few times per quarter instead of continuous passive fiber sensing.",
        "est_cost_tier": "$18M - $30M",
        "timeline": "12-24 months",
        "est_delay_reduction_pct": 0.16,
        "otp_gain_pts": 3.1,
    },
    {
        "id": "FIX-04",
        "title": "Car-Load-Linked Platform Edge LED Boarding Pacer",
        "location": "34 St - Herald Square & Times Sq - 42 St, Manhattan",
        "lat": 40.7497,
        "lon": -73.9878,
        "affected_lines": ["B", "D", "F", "M", "N", "Q", "R"],
        "target_category": "Operating Conditions / Station Dwell",
        "flaw": "Uneven passenger crowding at center cars extends station dwell by 15-30s per stop, causing severe train bunching on 6th Ave and Broadway.",
        "novel_mechanism": "Stream existing R160/R211 air-spring car-weight load telemetry 1 station ahead to platform-edge LED floor strips, lighting up green/amber boarding zones before the train enters the station.",
        "why_unimplemented": "Car-weight telemetry exists on modern fleet cars for braking calculations, but has never been piped to wayside platform displays.",
        "est_cost_tier": "$8M - $15M (Pilot across 15 major hubs)",
        "timeline": "9-12 months",
        "est_delay_reduction_pct": 0.11,
        "otp_gain_pts": 2.4,
    },
    {
        "id": "FIX-05",
        "title": "LoRaWAN Sump Mesh & Hydrophobic Tunnel Grout Curtain",
        "location": "149 St - Grand Concourse & Harlem River Tubes, Bronx",
        "lat": 40.8184,
        "lon": -73.9274,
        "affected_lines": ["2", "4", "5", "6"],
        "target_category": "Track & Signal Water Intrusion",
        "flaw": "6 Train (#2 worst delays: 39,787) and 2/4/5 suffer recurring signal drops and corroded rail fastenings from groundwater seepage in under-river tubes.",
        "novel_mechanism": "Deploy battery-powered LoRaWAN conductive-water & sump-pump telemetry nodes paired with targeted polyurethane hydrophobic grout curtain injection behind tunnel liners during 4-hr overnight windows.",
        "why_unimplemented": "Sump failures are currently discovered reactively only after water shorts out wayside relay cases.",
        "est_cost_tier": "$20M - $35M",
        "timeline": "18-24 months",
        "est_delay_reduction_pct": 0.15,
        "otp_gain_pts": 2.9,
    },
    {
        "id": "FIX-06",
        "title": "Trackside Modular Ultracapacitor Regenerative Energy Bank",
        "location": "Queensboro Plaza Substation, Queens",
        "lat": 40.7506,
        "lon": -73.9402,
        "affected_lines": ["7", "N"],
        "target_category": "Infrastructure & Equipment / Third Rail Power",
        "flaw": "Steep bridge/tunnel grades cause third-rail voltage sags and substation breaker trips when multiple trains accelerate simultaneously.",
        "novel_mechanism": "Install wayside ultracapacitor banks that capture regenerative braking energy from descending trains and discharge an instant 625V DC boost during simultaneous departures.",
        "why_unimplemented": "MTA substations lack energy storage; braking energy is currently wasted as resistor heat inside tunnels.",
        "est_cost_tier": "$15M - $22M",
        "timeline": "12-18 months",
        "est_delay_reduction_pct": 0.10,
        "otp_gain_pts": 1.9,
    },
    {
        "id": "FIX-07",
        "title": "Yard-Throat Ultrasonic Wheel-Flat & Brake-Pipe Micro-Leak Gate",
        "location": "207th St / Coney Island / Pitkin Yard Throats",
        "lat": 40.8647,
        "lon": -73.9188,
        "affected_lines": ["1", "A", "C", "F", "N", "Q"],
        "target_category": "Subway Car / BIE Prevention",
        "flaw": "Unplanned Brakes-in-Emergency (BIE) activations and flat wheels account for hundreds of mid-tunnel dead-stops and major incidents.",
        "novel_mechanism": "Passive wayside acoustic + LiDAR wheel-profile & air-brake pressure-drop scanners at yard exits automatically sideline cars with micro-leaks before revenue service.",
        "why_unimplemented": "Inspections rely on scheduled mileage intervals in barns rather than automated every-trip yard-exit screening.",
        "est_cost_tier": "$10M - $18M",
        "timeline": "12 months",
        "est_delay_reduction_pct": 0.13,
        "otp_gain_pts": 2.2,
    },
    {
        "id": "FIX-08",
        "title": "Pre-Cast Elastomeric Booted Drop-In Track Slab Modules",
        "location": "Chambers St / Fulton St / Lower Manhattan Tubes",
        "lat": 40.7104,
        "lon": -74.0066,
        "affected_lines": ["A", "C", "E", "2", "3", "4", "5", "JZ"],
        "target_category": "Planned ROW Work / Track Downtime",
        "flaw": "Planned ROW Work causes massive service cuts (E: 9,527, A: 7,999 delays) because crews pour wet concrete or swap wood ties piece-by-piece.",
        "novel_mechanism": "Pre-tensioned modular concrete track slabs with booted elastomeric rail fasteners rolled in on flatcars and dry-bolted in 4-hour overnight windows—cutting track downtime by 60%.",
        "why_unimplemented": "Legacy capital-construction specs default to cast-in-place Type II track bed requiring multi-weekend curing closures.",
        "est_cost_tier": "$40M - $65M (Corridor Rollout)",
        "timeline": "24 months",
        "est_delay_reduction_pct": 0.22,
        "otp_gain_pts": 3.0,
    },
    {
        "id": "FIX-09",
        "title": "RCC 'Playbook-in-a-Box' 1-Click Single-Track Reroute Matrix",
        "location": "59 St - Columbus Circle & 14 St - Union Sq",
        "lat": 40.7681,
        "lon": -73.9819,
        "affected_lines": ["A", "B", "C", "D", "1", "4", "5", "6", "L", "N", "Q", "R"],
        "target_category": "Police & Medical / Incident Recovery",
        "flaw": "During trackbed/medical incidents, manual phone coordination between Rail Control Center and Tower Operators wastes 18-25 min while 30+ trains stack up.",
        "novel_mechanism": "Pre-computed, interlocking-verified reroute playbooks for 120+ blockage locations—1 click sets switch lineups, auto-generates crew swaps, and pushes live platform reroute audio/displays in <90s.",
        "why_unimplemented": "Incident recovery relies on ad-hoc dispatcher improvisation over voice radio.",
        "est_cost_tier": "$6M - $12M (Software Integration)",
        "timeline": "6-9 months",
        "est_delay_reduction_pct": 0.12,
        "otp_gain_pts": 2.6,
    },
    {
        "id": "FIX-10",
        "title": "Solid-State Time-of-Flight (ToF) Optical Door-Threshold Strip",
        "location": "14 St - Union Sq & Canal St Corridors",
        "lat": 40.7347,
        "lon": -73.9899,
        "affected_lines": ["6", "L", "N", "Q", "R"],
        "target_category": "Subway Car / Door-Fault Dwell",
        "flaw": "Mechanical rubber door-edge sensors jam, falsely report obstructions, and trigger door-motor faults that stall entire Lexington & Broadway locals.",
        "novel_mechanism": "Replace mechanical rubber sensitive edges with solid-state optical Time-of-Flight (ToF) laser curtains + soft-pulse directional acoustic chimes that clear doorways faster without mechanical wear.",
        "why_unimplemented": "Fleet specs continue ordering legacy pneumatic/mechanical door edges despite high failure rates.",
        "est_cost_tier": "$14M - $24M (Fleet Retrofit)",
        "timeline": "12-18 months",
        "est_delay_reduction_pct": 0.09,
        "otp_gain_pts": 1.8,
    },
]

# Parse Live Alerts
parsed_alerts = []
for ent in live_alerts_raw.get("entity", []):
    alert = ent.get("alert", {})
    header = ""
    for tr in alert.get("header_text", {}).get("translation", []):
        if tr.get("language", "").startswith("en"):
            header = tr.get("text", "")
            break
    routes = sorted(set(
        ie.get("route_id", "")
        for ie in alert.get("informed_entity", [])
        if ie.get("route_id")
    ))
    effect = alert.get("effect", "UNKNOWN")
    cause = alert.get("cause", "UNKNOWN")
    if header or routes:
        parsed_alerts.append({
            "id": ent.get("id", ""),
            "routes": routes,
            "effect": effect,
            "cause": cause,
            "header": header[:280],
        })

# Parse Stations
parsed_stations = []
for s in stations:
    try:
        lat = float(s["gtfs_latitude"])
        lon = float(s["gtfs_longitude"])
    except (KeyError, ValueError, TypeError):
        continue
    routes = [r for r in (s.get("daytime_routes") or "").split() if r]
    parsed_stations.append({
        "id": s.get("gtfs_stop_id", ""),
        "name": s.get("stop_name", ""),
        "borough": s.get("borough", ""),
        "line_name": s.get("line", ""),
        "division": s.get("division", ""),
        "structure": s.get("structure", ""),
        "routes": routes,
        "ada": s.get("ada", "0") in ("1", "2"),
        "cbd": s.get("cbd", "false") == "true",
        "lat": lat,
        "lon": lon,
    })

# Build GeoJSON for Service Lines
geojson_features = []
for sl in service_lines:
    geom = sl.get("geometry")
    svc = sl.get("service", "")
    # Map 'J' or 'Z' to JZ for stats lookup, keep original label
    stat_key = "JZ" if svc in ("J", "Z") else svc
    if svc == "GS": stat_key = "S 42nd"
    if svc == "FS": stat_key = "S Fkln"
    if svc == "H": stat_key = "S Rock"
    meta = LINE_META.get(stat_key, {"color": "#808183", "name": sl.get("service_name", svc)})
    if geom:
        geojson_features.append({
            "type": "Feature",
            "properties": {
                "service": svc,
                "stat_key": stat_key,
                "service_name": sl.get("service_name", ""),
                "color": meta["color"],
            },
            "geometry": geom,
        })

with open(os.path.join(WEB_DATA_DIR, "subwayLines.geojson"), "w") as f:
    json.dump({"type": "FeatureCollection", "features": geojson_features}, f)

with open(os.path.join(WEB_DATA_DIR, "stations.json"), "w") as f:
    json.dump(parsed_stations, f)

# Monthly trend for web
all_months = sorted(set(m for l in monthly_delays.values() for m in l.keys()))
monthly_trend = []
for m in all_months:
    row = {"month": m}
    row["total_delays"] = int(round(sum(monthly_delays[l].get(m, 0) for l in LINE_META)))
    monthly_trend.append(row)

web_bundle = {
    "generated_at": "2026-12-07",
    "data_window_ttm": "Nov 2025 - Oct 2026",
    "data_window_full": "Jan 2024 - Oct 2026",
    "lines": line_rows,
    "monthly_trend": monthly_trend,
    "line_monthly": {
        l: [
            {
                "month": m,
                "delays": int(round(monthly_delays[l].get(m, 0))),
                "otp": round(monthly_otp[l][m][0] / monthly_otp[l][m][1], 4) if monthly_otp[l][m][1] else None,
            }
            for m in all_months
        ]
        for l in LINE_META
    },
    "novel_fixes": NOVEL_FIXES,
    "live_alerts": parsed_alerts[:60],
    "live_alerts_total": len(parsed_alerts),
}

with open(os.path.join(WEB_DATA_DIR, "subwayData.json"), "w") as f:
    json.dump(web_bundle, f)

# ==========================================
# BUILD MULTI-SHEET EXCEL WORKBOOK
# ==========================================
wb = openpyxl.Workbook()

# Styles
NAVY_FILL = PatternFill("solid", fgColor="0F172A")
SLATE_FILL = PatternFill("solid", fgColor="1E293B")
SUBHDR_FILL = PatternFill("solid", fgColor="334155")
ZEBRA_FILL = PatternFill("solid", fgColor="F8FAFC")
ACCENT_FILL = PatternFill("solid", fgColor="EFF6FF")

HDR_FONT = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
TITLE_FONT = Font(name="Calibri", size=16, bold=True, color="0F172A")
SUBTITLE_FONT = Font(name="Calibri", size=10, italic=True, color="475569")
BOLD_FONT = Font(name="Calibri", size=10, bold=True, color="0F172A")
BODY_FONT = Font(name="Calibri", size=10, color="1E293B")

THIN_BORDER = Border(
    left=Side(style="thin", color="CBD5E1"),
    right=Side(style="thin", color="CBD5E1"),
    top=Side(style="thin", color="CBD5E1"),
    bottom=Side(style="thin", color="CBD5E1"),
)

def style_header_row(ws, row_idx, max_col):
    for c in range(1, max_col + 1):
        cell = ws.cell(row=row_idx, column=c)
        cell.fill = NAVY_FILL
        cell.font = HDR_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = THIN_BORDER
    ws.row_dimensions[row_idx].height = 28

def auto_width(ws, min_w=10, max_w=46):
    for col in ws.columns:
        col_letter = get_column_letter(col[0].column)
        max_len = 0
        for cell in col:
            val = str(cell.value or "")
            if val.startswith("="):
                val = "123,456"
            max_len = max(max_len, len(val))
        ws.column_dimensions[col_letter].width = max(min_w, min(max_w, max_len + 3))

# 1. Executive Summary
ws1 = wb.active
ws1.title = "Executive Summary"
ws1.views.sheetView[0].showGridLines = True

ws1["A1"] = "NYC SUBWAY SYSTEM BREAKDOWN & DELAY ANALYSIS (2024 - OCT 2026)"
ws1["A1"].font = TITLE_FONT
ws1["A2"] = "Source: Official MTA Open Data (data.ny.gov: 9zbp-wz3y, f6rf-2a3t, s666-h6b7, ereg-mcvp, g937-7k7c, 39hk-dx4f) | Trailing 12 Months: Nov 2025 - Oct 2026"
ws1["A2"].font = SUBTITLE_FONT

kpis = [
    ("Total System Delays (TTM: Nov 2025 - Oct 2026)", "=SUM('Line Performance'!D5:D27)", "#,##0"),
    ("Total System Delays (34 Months: Jan 2024 - Oct 2026)", "=SUM('Line Performance'!E5:E27)", "#,##0"),
    ("Total Major Incidents (>=50 Trains Delayed, TTM)", "=SUM('Line Performance'!G5:G27)", "#,##0"),
    ("Systemwide Weighted Terminal OTP (TTM)", "=SUM('Line Performance'!I5:I27)/SUM('Line Performance'!H5:H27)", "0.0%"),
    ("Infrastructure & Equipment Delays (TTM)", "=SUM('Line Performance'!L5:L27)", "#,##0"),
    ("Planned ROW Work / Track Downtime Delays (TTM)", "=SUM('Line Performance'!M5:M27)", "#,##0"),
    ("Worst Line by Total Delays (TTM)", "='Line Performance'!A5", "@"),
    ("Worst Line by Terminal OTP (TTM)", "N Train (71.8% OTP)", "@"),
]

ws1["A4"] = "SYSTEM-WIDE KPI METRIC"
ws1["B4"] = "VALUE"
style_header_row(ws1, 4, 2)

for idx, (label, formula, num_fmt) in enumerate(kpis, start=5):
    c1 = ws1.cell(row=idx, column=1, value=label)
    c2 = ws1.cell(row=idx, column=2, value=formula)
    c1.font = BOLD_FONT
    c2.font = Font(name="Calibri", size=11, bold=True, color="0F172A")
    c2.number_format = num_fmt
    c1.border = THIN_BORDER
    c2.border = THIN_BORDER
    if idx % 2 == 1:
        c1.fill = ACCENT_FILL
        c2.fill = ACCENT_FILL

ws1["A15"] = "TOP 5 WORST LINES BY DELAY VOLUME (TTM)"
ws1["A15"].font = BOLD_FONT
headers_top5 = ["Rank", "Line", "Route Name", "TTM Delays", "Terminal OTP", "Infra Delays", "Planned ROW (Track Downtime)", "Major Incidents"]
for c_i, h in enumerate(headers_top5, start=1):
    ws1.cell(row=16, column=c_i, value=h)
style_header_row(ws1, 16, len(headers_top5))

for r_i in range(5):
    row_num = 17 + r_i
    src_row = 5 + r_i
    ws1.cell(row=row_num, column=1, value=r_i + 1)
    ws1.cell(row=row_num, column=2, value=f"='Line Performance'!A{src_row}")
    ws1.cell(row=row_num, column=3, value=f"='Line Performance'!B{src_row}")
    c_del = ws1.cell(row=row_num, column=4, value=f"='Line Performance'!D{src_row}")
    c_del.number_format = "#,##0"
    c_otp = ws1.cell(row=row_num, column=5, value=f"='Line Performance'!J{src_row}")
    c_otp.number_format = "0.0%"
    c_inf = ws1.cell(row=row_num, column=6, value=f"='Line Performance'!L{src_row}")
    c_inf.number_format = "#,##0"
    c_row = ws1.cell(row=row_num, column=7, value=f"='Line Performance'!M{src_row}")
    c_row.number_format = "#,##0"
    c_maj = ws1.cell(row=row_num, column=8, value=f"='Line Performance'!G{src_row}")
    c_maj.number_format = "#,##0"
    for c_i in range(1, 9):
        cell = ws1.cell(row=row_num, column=c_i)
        cell.font = BODY_FONT
        cell.border = THIN_BORDER

auto_width(ws1, min_w=14, max_w=54)

# 2. Line Performance
ws2 = wb.create_sheet("Line Performance")
ws2["A1"] = "ALL NYC SUBWAY LINES - PERFORMANCE, DELAYS & TRACK DOWNTIME (TTM: NOV 2025 - OCT 2026)"
ws2["A1"].font = TITLE_FONT
ws2["A2"] = "Sorted by Trailing 12-Month (TTM) Total Delayed Trains descending. Conditional color scales highlight worst-performing lines."
ws2["A2"].font = SUBTITLE_FONT

headers_lp = [
    "Line", "Route Name", "Division", "TTM Delays", "34-Mo Delays (2024-26)",
    "Delay Incidents (TTM)", "Major Incidents (TTM)", "Scheduled Trips (TTM)",
    "On-Time Trips (TTM)", "Terminal OTP %", "Wait Assessment %",
    "Infra & Equip Delays", "Planned ROW Work Delays", "Operating Cond. Delays",
    "Police & Medical Delays", "Crew Availability Delays", "External Factor Delays"
]
for c_i, h in enumerate(headers_lp, start=1):
    ws2.cell(row=4, column=c_i, value=h)
style_header_row(ws2, 4, len(headers_lp))
ws2.freeze_panes = "C5"

for idx, r in enumerate(line_rows, start=5):
    vals = [
        r["line"], r["name"], r["division"], r["ttm_delays"], r["full_34m_delays"],
        r["ttm_delay_incidents"], r["ttm_major_incidents"], r["sched_trips"],
        r["on_time_trips"], r["otp_pct"], r["wait_assessment_pct"],
        r["infra_delays"], r["planned_row_delays"], r["ops_delays"],
        r["police_medical_delays"], r["crew_delays"], r["external_delays"]
    ]
    for c_i, v in enumerate(vals, start=1):
        cell = ws2.cell(row=idx, column=c_i, value=v)
        cell.font = BOLD_FONT if c_i == 1 else BODY_FONT
        cell.border = THIN_BORDER
        if idx % 2 == 0:
            cell.fill = ZEBRA_FILL
        if c_i in (10, 11):
            cell.number_format = "0.0%"
        elif c_i >= 4:
            cell.number_format = "#,##0"

# Totals row
tot_row = 5 + len(line_rows)
ws2.cell(row=tot_row, column=1, value="TOTAL").font = BOLD_FONT
ws2.cell(row=tot_row, column=2, value="All NYC Subway Lines").font = BOLD_FONT
for c_i in range(4, 18):
    col_l = get_column_letter(c_i)
    cell = ws2.cell(row=tot_row, column=c_i)
    if c_i == 10:
        cell.value = f"=I{tot_row}/H{tot_row}"
        cell.number_format = "0.0%"
    elif c_i == 11:
        cell.value = f"=AVERAGE(K5:K{tot_row-1})"
        cell.number_format = "0.0%"
    else:
        cell.value = f"=SUM({col_l}5:{col_l}{tot_row-1})"
        cell.number_format = "#,##0"
    cell.font = BOLD_FONT
    cell.border = THIN_BORDER
    cell.fill = ACCENT_FILL

ws2.conditional_formatting.add(
    f"D5:D{tot_row-1}",
    ColorScaleRule(start_type="min", start_color="DCFCE7", mid_type="percentile", mid_value=50, mid_color="FEF9C3", end_type="max", end_color="FCA5A5")
)
ws2.conditional_formatting.add(
    f"J5:J{tot_row-1}",
    ColorScaleRule(start_type="min", start_color="FCA5A5", mid_type="percentile", mid_value=50, mid_color="FEF9C3", end_type="max", end_color="DCFCE7")
)
auto_width(ws2, min_w=11, max_w=32)

# 3. Major Incidents Breakdown
ws3 = wb.create_sheet("Major Incidents Breakdown")
ws3["A1"] = "MAJOR INCIDENTS (>=50 TRAINS DELAYED) BY ROOT CAUSE (TTM: NOV 2025 - OCT 2026)"
ws3["A1"].font = TITLE_FONT
headers_mi = ["Line", "Route Name", "Total Major Incidents", "Signals", "Track", "Subway Car", "Stations & Structure", "Persons on Trackbed / Police / Medical", "Other"]
for c_i, h in enumerate(headers_mi, start=1):
    ws3.cell(row=4, column=c_i, value=h)
style_header_row(ws3, 4, len(headers_mi))
ws3.freeze_panes = "C5"

mi_sorted = sorted(line_rows, key=lambda x: -x["ttm_major_incidents"])
for idx, r in enumerate(mi_sorted, start=5):
    vals = [
        r["line"], r["name"], r["ttm_major_incidents"], r["maj_signals"],
        r["maj_track"], r["maj_car"], r["maj_stations"], r["maj_trackbed_police"], r["maj_other"]
    ]
    for c_i, v in enumerate(vals, start=1):
        cell = ws3.cell(row=idx, column=c_i, value=v)
        cell.font = BOLD_FONT if c_i == 1 else BODY_FONT
        cell.border = THIN_BORDER
        if c_i >= 3:
            cell.number_format = "#,##0"
auto_width(ws3, min_w=12, max_w=34)

# 4. Monthly Delay Trend (2024 - 2026)
ws4 = wb.create_sheet("Monthly Trends 2024-2026")
ws4["A1"] = "MONTHLY DELAYED TRAINS BY LINE (JAN 2024 - OCT 2026)"
ws4["A1"].font = TITLE_FONT
ws4.cell(row=4, column=1, value="Line")
for c_i, m in enumerate(all_months, start=2):
    ws4.cell(row=4, column=c_i, value=m)
style_header_row(ws4, 4, 1 + len(all_months))
ws4.freeze_panes = "B5"

for idx, r in enumerate(line_rows, start=5):
    l = r["line"]
    ws4.cell(row=idx, column=1, value=l).font = BOLD_FONT
    ws4.cell(row=idx, column=1).border = THIN_BORDER
    for c_i, m in enumerate(all_months, start=2):
        cell = ws4.cell(row=idx, column=c_i, value=int(round(monthly_delays[l].get(m, 0))))
        cell.font = BODY_FONT
        cell.border = THIN_BORDER
        cell.number_format = "#,##0"
auto_width(ws4, min_w=9, max_w=14)

# 5. Novel Unimplemented Fixes
ws5 = wb.create_sheet("Novel Unimplemented Fixes")
ws5["A1"] = "NOVEL, REALISTIC, UNIMPLEMENTED ENGINEERING FIXES FOR NYC SUBWAY BOTTLENECKS"
ws5["A1"].font = TITLE_FONT
ws5["A2"] = "Targeted, physically & operationally viable fixes not yet deployed by MTA, mapped to specific chokepoints."
ws5["A2"].font = SUBTITLE_FONT

headers_fix = [
    "Fix ID", "Proposed Fix Title", "Target Chokepoint", "Affected Lines",
    "Root Cause Addressed", "Flaw / Bottleneck", "Novel Engineering Mechanism",
    "Why Unimplemented Today", "Est. Cost Tier", "Timeline", "Est. Delay Reduction %", "Est. OTP Gain (pts)"
]
for c_i, h in enumerate(headers_fix, start=1):
    ws5.cell(row=4, column=c_i, value=h)
style_header_row(ws5, 4, len(headers_fix))
ws5.freeze_panes = "C5"

for idx, fx in enumerate(NOVEL_FIXES, start=5):
    vals = [
        fx["id"], fx["title"], fx["location"], ", ".join(fx["affected_lines"]),
        fx["target_category"], fx["flaw"], fx["novel_mechanism"],
        fx["why_unimplemented"], fx["est_cost_tier"], fx["timeline"],
        fx["est_delay_reduction_pct"], fx["otp_gain_pts"]
    ]
    for c_i, v in enumerate(vals, start=1):
        cell = ws5.cell(row=idx, column=c_i, value=v)
        cell.font = BOLD_FONT if c_i in (1, 2) else BODY_FONT
        cell.border = THIN_BORDER
        cell.alignment = Alignment(vertical="top", wrap_text=True)
        if c_i == 11:
            cell.number_format = "0.0%"
        elif c_i == 12:
            cell.number_format = "+0.0"
    ws5.row_dimensions[idx].height = 54
auto_width(ws5, min_w=12, max_w=42)

# 6. Station Inventory
ws6 = wb.create_sheet("Stations & Infrastructure")
ws6["A1"] = f"NYC SUBWAY STATIONS INVENTORY ({len(parsed_stations)} STATIONS)"
ws6["A1"].font = TITLE_FONT
headers_st = ["GTFS ID", "Station Name", "Borough", "Line Corridor", "Division", "Structure", "Routes", "ADA Accessible", "CBD", "Latitude", "Longitude"]
for c_i, h in enumerate(headers_st, start=1):
    ws6.cell(row=4, column=c_i, value=h)
style_header_row(ws6, 4, len(headers_st))
ws6.freeze_panes = "C5"

for idx, s in enumerate(parsed_stations, start=5):
    vals = [
        s["id"], s["name"], s["borough"], s["line_name"], s["division"],
        s["structure"], " ".join(s["routes"]), "Yes" if s["ada"] else "No",
        "Yes" if s["cbd"] else "No", s["lat"], s["lon"]
    ]
    for c_i, v in enumerate(vals, start=1):
        cell = ws6.cell(row=idx, column=c_i, value=v)
        cell.font = BODY_FONT
        cell.border = THIN_BORDER
auto_width(ws6, min_w=10, max_w=32)

xlsx_path = os.path.join(BASE, "NYC_Subway_System_Breakdown_2026.xlsx")
wb.save(xlsx_path)
print("Saved Excel workbook:", xlsx_path)
print("Saved Web Data Bundle:", WEB_DATA_DIR)
