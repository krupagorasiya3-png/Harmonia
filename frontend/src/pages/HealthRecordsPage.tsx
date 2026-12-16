import React, { useEffect, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Download,
  FileHeart,
  FileText,
  Flame,
  Info,
  Pill,
  Plus,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { apiRequest, downloadPdf } from "../lib/api";
import { cn, formatDisplayDate } from "../lib/utils";
import { Badge, Button, Card, EmptyState, Input, Textarea } from "../components/ui/Primitives";

interface RecordsPayload {
  symptoms: Array<{ id: number; symptom_name: string; severity: number; recorded_date: string; notes: string | null }>;
  medicines: Array<{
    id: number;
    medicine_name: string;
    dosage: string;
    schedule_time: string;
    frequency: string;
    reminder_enabled: boolean;
    taken_today: boolean;
    notes: string | null;
  }>;
  appointments: Array<{
    id: number;
    doctor_name: string;
    specialty: string | null;
    appointment_date: string;
    appointment_time: string;
    location: string | null;
    notes: string | null;
    status: string;
  }>;
  reports: Array<{
    id: number;
    title: string;
    date_range_start: string;
    date_range_end: string;
    summary_snapshot: Record<string, number>;
    created_at: string;
  }>;
}

export const HealthRecordsPage: React.FC = () => {
  const [data, setData] = useState<RecordsPayload | null>(null);
  const [tab, setTab] = useState<"symptoms" | "medicines" | "appointments" | "reports">("symptoms");

  const todayIso = new Date().toISOString().slice(0, 10);

  // Symptom form
  const [symName, setSymName] = useState("");
  const [symSeverity, setSymSeverity] = useState(2);
  const [symDate, setSymDate] = useState(todayIso);
  const [symNotes, setSymNotes] = useState("");

  // Medicine form
  const [medName, setMedName] = useState("");
  const [medDosage, setMedDosage] = useState("");
  const [medTime, setMedTime] = useState("08:30 AM");
  const [medFreq, setMedFreq] = useState("Daily");

  // Appointment form
  const [docName, setDocName] = useState("");
  const [specialty, setSpecialty] = useState("Gynecologist");
  const [apptDate, setApptDate] = useState(todayIso);
  const [apptTime, setApptTime] = useState("11:00 AM");
  const [apptLocation, setApptLocation] = useState("");
  const [apptNotes, setApptNotes] = useState("");

  // Report form
  const [reportTitle, setReportTitle] = useState("");
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const loadRecords = async () => {
    const res = await apiRequest<RecordsPayload>("/api/records");
    setData(res);
  };

  useEffect(() => {
    loadRecords();
  }, []);

  const addSymptom = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/records/symptoms", {
      method: "POST",
      body: JSON.stringify({
        symptom_name: symName,
        severity: symSeverity,
        recorded_date: symDate,
        notes: symNotes || undefined,
      }),
    });
    setSymName("");
    setSymNotes("");
    loadRecords();
  };

  const addMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/records/medicines", {
      method: "POST",
      body: JSON.stringify({
        medicine_name: medName,
        dosage: medDosage,
        schedule_time: medTime,
        frequency: medFreq,
        reminder_enabled: true,
      }),
    });
    setMedName("");
    setMedDosage("");
    loadRecords();
  };

  const toggleMedicineTaken = async (id: number) => {
    await apiRequest(`/api/records/medicines/${id}/toggle-taken`, { method: "POST" });
    loadRecords();
  };

  const addAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/records/appointments", {
      method: "POST",
      body: JSON.stringify({
        doctor_name: docName,
        specialty,
        appointment_date: apptDate,
        appointment_time: apptTime,
        location: apptLocation || undefined,
        notes: apptNotes || undefined,
      }),
    });
    setDocName("");
    setApptLocation("");
    setApptNotes("");
    loadRecords();
  };

  const generateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingPdf(true);
    try {
      const res = await apiRequest<{ id: number }>("/api/records/reports", {
        method: "POST",
        body: JSON.stringify({ title: reportTitle || undefined }),
      });
      setReportTitle("");
      await loadRecords();
      await downloadPdf(`/api/records/reports/${res.id}/pdf`, `Harmonia_Health_Report_${res.id}.pdf`);
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-[#26232B]">Health Records</h1>
        <p className="text-sm text-[#5E5768] mt-1">
          Centralized symptoms, medicine reminders, doctor visits, and downloadable PDF health reports.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap rounded-xl bg-[#F5F1EC] p-1 w-fit gap-1">
        {[
          { key: "symptoms", label: "Symptoms", icon: Flame },
          { key: "medicines", label: "Medicine Records", icon: Pill },
          { key: "appointments", label: "Appointments", icon: Stethoscope },
          { key: "reports", label: "Health Reports (PDF)", icon: FileText },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key as any)}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition",
                tab === t.key ? "bg-white text-[#26232B] shadow-xs" : "text-[#5E5768]"
              )}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* A. Symptoms */}
      {tab === "symptoms" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-6 h-fit">
            <h3 className="font-serif text-xl text-[#26232B] mb-4">Record Symptom</h3>
            <form onSubmit={addSymptom} className="space-y-3">
              <Input required value={symName} onChange={(e) => setSymName(e.target.value)} placeholder="e.g. Mild Cramps, Bloating" />
              <div>
                <label className="block text-xs text-[#5E5768] mb-1">Severity ({symSeverity}/5)</label>
                <input type="range" min={1} max={5} value={symSeverity} onChange={(e) => setSymSeverity(Number(e.target.value))} className="w-full accent-[#8065C7]" />
              </div>
              <Input type="date" value={symDate} onChange={(e) => setSymDate(e.target.value)} />
              <Textarea rows={2} value={symNotes} onChange={(e) => setSymNotes(e.target.value)} placeholder="Optional notes..." />
              <Button type="submit" className="w-full"><Plus className="w-4 h-4" /> Save Symptom</Button>
            </form>
          </Card>

          <Card className="lg:col-span-2 p-6">
            <h3 className="font-serif text-xl text-[#26232B] mb-4">Symptom History</h3>
            {data?.symptoms && data.symptoms.length > 0 ? (
              <div className="space-y-2.5">
                {data.symptoms.map((s) => (
                  <div key={s.id} className="p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2] flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[#26232B]">{s.symptom_name}</span>
                        <Badge tone={s.severity >= 4 ? "rose" : "lavender"}>Severity {s.severity}/5</Badge>
                      </div>
                      <p className="text-xs text-[#5E5768] mt-1">
                        {formatDisplayDate(s.recorded_date)} {s.notes ? `• ${s.notes}` : ""}
                      </p>
                    </div>
                    <button
                      onClick={async () => {
                        await apiRequest(`/api/records/symptoms/${s.id}`, { method: "DELETE" });
                        loadRecords();
                      }}
                      className="p-1.5 text-[#8B8396] hover:text-[#9E3F5A]"
                      aria-label="Delete symptom"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={<Flame className="w-5 h-5" />} title="No symptoms logged" description="Log symptoms whenever you notice them." />
            )}
          </Card>
        </div>
      )}

      {/* B. Medicines */}
      {tab === "medicines" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-6 h-fit">
            <h3 className="font-serif text-xl text-[#26232B] mb-4">Add Medicine / Supplement</h3>
            <form onSubmit={addMedicine} className="space-y-3">
              <Input required value={medName} onChange={(e) => setMedName(e.target.value)} placeholder="Medicine name" />
              <Input required value={medDosage} onChange={(e) => setMedDosage(e.target.value)} placeholder="Prescribed dosage (e.g. 500 mg)" />
              <Input required value={medTime} onChange={(e) => setMedTime(e.target.value)} placeholder="Schedule time (e.g. 08:30 AM)" />
              <Input required value={medFreq} onChange={(e) => setMedFreq(e.target.value)} placeholder="Frequency (e.g. Daily)" />
              <Button type="submit" className="w-full"><Plus className="w-4 h-4" /> Add Reminder</Button>
            </form>
          </Card>

          <Card className="lg:col-span-2 p-6">
            <h3 className="font-serif text-xl text-[#26232B] mb-4">Your Scheduled Medicines</h3>
            {data?.medicines && data.medicines.length > 0 ? (
              <div className="space-y-3">
                {data.medicines.map((med) => (
                  <div key={med.id} className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#26232B]">{med.medicine_name}</span>
                        <Badge tone="neutral">{med.dosage}</Badge>
                      </div>
                      <p className="text-xs text-[#5E5768] mt-1">
                        {med.schedule_time} • {med.frequency}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant={med.taken_today ? "soft" : "primary"}
                        onClick={() => toggleMedicineTaken(med.id)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {med.taken_today ? "Taken Today" : "Mark Taken"}
                      </Button>
                      <button
                        onClick={async () => {
                          await apiRequest(`/api/records/medicines/${med.id}`, { method: "DELETE" });
                          loadRecords();
                        }}
                        className="p-1.5 text-[#8B8396] hover:text-[#9E3F5A]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={<Pill className="w-5 h-5" />} title="No medicine reminders" description="Add doctor-prescribed medicines or supplements to track adherence." />
            )}
          </Card>
        </div>
      )}

      {/* C. Appointments */}
      {tab === "appointments" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-6 h-fit">
            <h3 className="font-serif text-xl text-[#26232B] mb-4">Add Doctor Appointment</h3>
            <form onSubmit={addAppointment} className="space-y-3">
              <Input required value={docName} onChange={(e) => setDocName(e.target.value)} placeholder="Doctor name" />
              <Input value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="Specialty (e.g. Gynecologist)" />
              <div className="grid grid-cols-2 gap-2">
                <Input type="date" required value={apptDate} onChange={(e) => setApptDate(e.target.value)} />
                <Input required value={apptTime} onChange={(e) => setApptTime(e.target.value)} placeholder="11:00 AM" />
              </div>
              <Input value={apptLocation} onChange={(e) => setApptLocation(e.target.value)} placeholder="Clinic / Hospital" />
              <Textarea rows={2} value={apptNotes} onChange={(e) => setApptNotes(e.target.value)} placeholder="Questions to discuss..." />
              <Button type="submit" className="w-full"><Plus className="w-4 h-4" /> Save Appointment</Button>
            </form>
          </Card>

          <Card className="lg:col-span-2 p-6">
            <h3 className="font-serif text-xl text-[#26232B] mb-4">Scheduled Appointments</h3>
            {data?.appointments && data.appointments.length > 0 ? (
              <div className="space-y-3">
                {data.appointments.map((a) => (
                  <div key={a.id} className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2] flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#26232B]">{a.doctor_name}</span>
                        {a.specialty && <Badge tone="lavender">{a.specialty}</Badge>}
                      </div>
                      <p className="text-xs text-[#5E5768] mt-1 flex items-center gap-1.5">
                        <CalendarClock className="w-3.5 h-3.5 text-[#8065C7]" />
                        {formatDisplayDate(a.appointment_date)} at {a.appointment_time}
                        {a.location ? ` • ${a.location}` : ""}
                      </p>
                      {a.notes && <p className="text-xs text-[#8B8396] mt-1">{a.notes}</p>}
                    </div>
                    <button
                      onClick={async () => {
                        await apiRequest(`/api/records/appointments/${a.id}`, { method: "DELETE" });
                        loadRecords();
                      }}
                      className="p-1.5 text-[#8B8396] hover:text-[#9E3F5A]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={<Stethoscope className="w-5 h-5" />} title="No appointments scheduled" description="Save upcoming gynecologist or wellness visits here." />
            )}
          </Card>
        </div>
      )}

      {/* D. Health Reports (PDF) */}
      {tab === "reports" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-6 h-fit space-y-4">
            <h3 className="font-serif text-xl text-[#26232B]">Generate Health Report</h3>
            <p className="text-xs text-[#5E5768] leading-relaxed">
              Compile your recorded cycle history, symptoms, moods, sleep, activity, and medication schedule into a clean, doctor-ready PDF.
            </p>
            <form onSubmit={generateReport} className="space-y-3">
              <Input
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                placeholder="Report title (optional)"
              />
              <Button type="submit" disabled={generatingPdf} className="w-full">
                <Download className="w-4 h-4" />
                {generatingPdf ? "Generating PDF..." : "Generate & Download PDF"}
              </Button>
            </form>
            <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#EBE6F2] text-[11px] text-[#5E5768] flex items-start gap-2">
              <Info className="w-3.5 h-3.5 text-[#8065C7] shrink-0 mt-0.5" />
              Reports clearly label all entries as user-recorded data and do not generate medical diagnoses.
            </div>
          </Card>

          <Card className="lg:col-span-2 p-6">
            <h3 className="font-serif text-xl text-[#26232B] mb-4">Generated Reports</h3>
            {data?.reports && data.reports.length > 0 ? (
              <div className="space-y-3">
                {data.reports.map((r) => (
                  <div key={r.id} className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#EBE6F2] flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#26232B]">{r.title}</p>
                      <p className="text-xs text-[#5E5768] mt-1">
                        Window: {formatDisplayDate(r.date_range_start)} – {formatDisplayDate(r.date_range_end)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => downloadPdf(`/api/records/reports/${r.id}/pdf`, `Harmonia_Health_Report_${r.id}.pdf`)}
                    >
                      <Download className="w-3.5 h-3.5" /> Download PDF
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<FileHeart className="w-5 h-5" />}
                title="No reports generated yet"
                description="Generate a PDF summary whenever you'd like to share your recorded history with a clinician."
              />
            )}
          </Card>
        </div>
      )}
    </div>
  );
};
