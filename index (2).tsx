import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { screenshotError } from "@/lib/screenshot-validation";
import { supabase } from "@/integrations/supabase/client";
import { trackVisitorPresence } from "@/lib/visitor-presence";
import { CheckCircle2, GraduationCap, ImagePlus, ShieldCheck, X } from "lucide-react";
import capturedCSS from "../styles/site.css?raw";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "OLAMS · Submit a Question" },
    { name: "description", content: "Submit your question or challenge to OLAMS anonymously." },
    { property: "og:title", content: "OLAMS · Submit a Question" },
    { property: "og:description", content: "Submit your question or challenge to OLAMS anonymously." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  staticData: { importedDocument: { html: { "lang": "en" }, body: {  } } },
  component: Index,
});

const inputClass = "w-full rounded-md border border-input bg-card px-3 py-2.5 text-[0.95rem] text-foreground outline-hidden transition focus:border-primary focus:ring-3 focus:ring-primary/20";

function Index() {
  const [body, setBody] = useState("");
  const [educationLevel, setEducationLevel] = useState<"Diploma" | "Degree" | "">("");
  const [file, setFile] = useState<File | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (image) URL.revokeObjectURL(image); }, [image]);
  trackVisitorPresence();

  function attach(f: File) {
    const msg = screenshotError(f);
    setError(msg);
    if (msg) { if (fileInput.current) fileInput.current.value = ""; return; }
    setFile(f);
    setImage(URL.createObjectURL(f));
  }
  function removeImage() {
    setFile(null); setImage(null);
    if (fileInput.current) fileInput.current.value = "";
  }

  return (
    <>
      <style>{capturedCSS}</style>
      <main className="submission-page flex min-h-svh flex-col items-center justify-center bg-background px-4 py-8 sm:py-10">
        <div className="w-full max-w-[456px] overflow-hidden rounded-2xl border border-border/60 bg-card shadow-submission-card">
          <header className="flex flex-col items-center bg-submission-header px-6 py-8 text-center text-submission-header-foreground">
            <img className="mb-4 h-20 w-20 object-contain brightness-0 invert" src="/site-assets/da83ae5ed40eea5e.png" alt="HESLB seal" width={80} height={80} fetchPriority="high" />
            <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] opacity-70">Student support</p>
            <h1 className="text-2xl font-semibold tracking-tight">OLAMS Helpdesk</h1>
            <p className="mt-2 max-w-xs text-sm leading-relaxed opacity-80">Submit your question or challenge. We’re here to help.</p>
          </header>

          <div className="px-5 py-7 sm:px-7">
            {sent ? (
              <div className="space-y-4 py-10 text-center" role="status" aria-live="polite">
                <CheckCircle2 className="mx-auto h-16 w-16 text-submission-success" aria-hidden="true" />
                <h2 className="text-xl font-semibold text-foreground">Sent</h2>
                <p className="text-sm text-muted-foreground">Your challenge has been sent successfully.</p>
              </div>
            ) : (
              <form aria-busy={submitting} className="space-y-6" onSubmit={async (event) => {
                event.preventDefault();
                if (submitting) return;
                if (!educationLevel) { setError("Please select Diploma or Degree."); return; }
                if (!body.trim()) { setError("Please enter your question or challenge."); return; }
                setError(null);
                setSubmitting(true);
                try {
                let screenshotPath: string | null = null;
                if (file) {
                  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
                  const path = `submissions/${crypto.randomUUID()}.${ext}`;
                  const { error: uploadError } = await supabase.storage.from("olams-screenshots").upload(path, file, { contentType: file.type });
                  if (uploadError) throw new Error("Your screenshot could not be uploaded. Please try again.");
                  screenshotPath = path;
                }
                const { error: saveError } = await supabase.from("olams_messages").insert({
                  body: body.trim(),
                  education_level: educationLevel,
                  screenshot_name: file?.name ?? null,
                  screenshot_path: screenshotPath,
                });
                if (saveError) throw new Error("Your challenge could not be sent. Please try again.");
                setSent(true);
                } catch (cause) {
                  setError(cause instanceof Error ? cause.message : "Your challenge could not be sent. Please try again.");
                } finally {
                  setSubmitting(false);
                }
              }}>
                <fieldset>
                  <legend className="mb-3 text-sm font-medium text-foreground">Education level</legend>
                  <div className="grid grid-cols-2 gap-3">
                    {(["Diploma", "Degree"] as const).map((level) => (
                      <label key={level} className="relative cursor-pointer">
                        <input className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0" type="radio" name="education-level" value={level} required checked={educationLevel === level} disabled={submitting} onChange={() => { setEducationLevel(level); setError(null); }} />
                        <span className="flex min-h-14 items-center justify-center gap-2 rounded-lg border border-border bg-card text-sm font-medium text-muted-foreground transition peer-checked:border-primary peer-checked:bg-primary/5 peer-checked:text-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
                          <GraduationCap size={19} aria-hidden="true" />{level}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="body">Question / Challenge</label>
                  <textarea className={`${inputClass} resize-y leading-relaxed`} id="body" maxLength={2000} rows={4} required value={body}
                    onChange={(e) => { setBody(e.target.value); if (error) setError(null); }}
                    onPaste={(e) => { const f = Array.from(e.clipboardData.files).find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); attach(f); } }}
                    placeholder="Describe your question or challenge..." />
                  <p className="mt-1 text-right text-xs text-muted-foreground">{body.length}/2000</p>
                </div>
                <div>
                  <input ref={fileInput} className="hidden" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose screenshot" onChange={(e) => { const f = e.target.files?.[0]; if (f) attach(f); }} />
                  {image ? (
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <img src={image} alt="Selected screenshot" className="h-14 w-14 rounded-md border border-border object-cover" />
                        <Button variant="destructive" size="icon" type="button" aria-label="Remove screenshot" title="Remove screenshot" disabled={submitting} onClick={removeImage} className="absolute -right-2 -top-2 h-7 w-7 rounded-full"><X size={14} aria-hidden="true" /></Button>
                      </div>
                      <span className="min-w-0 truncate text-xs text-muted-foreground">{file?.name}</span>
                    </div>
                  ) : (
                    <Button variant="outline" type="button" disabled={submitting} onClick={() => fileInput.current?.click()} className="h-auto min-h-11 w-full flex-wrap justify-start gap-1.5 bg-card px-3 py-2.5 text-primary hover:bg-primary/5"><ImagePlus size={16} aria-hidden="true" /> Add screenshot <span className="text-xs text-muted-foreground">(optional · or paste)</span></Button>
                  )}
                </div>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <Button variant="imported" type="submit" disabled={submitting} className="min-h-11 w-full rounded-md bg-primary px-4 py-2.5 text-base font-medium text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60">{submitting ? "Sending…" : "Submit"}</Button>
                <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground"><ShieldCheck size={14} aria-hidden="true" /> Anonymous · Your challenge is sent privately.</p>
              </form>
            )}
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">Never include your password in a message.</p>
        <p className="mt-1 text-center text-xs text-muted-foreground">© 2026 OLAMS. All rights reserved.</p>
      </main>
      <ImportedAsideEditWithLovable />
    </>
  );
}

function ImportedAsideEditWithLovable() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <aside className="normal-case! [will-change:transform,opacity]" id="lovable-badge" role="complementary" dir="ltr" lang="en" aria-label="Edit with Lovable"><a aria-label="Edit with Lovable" href="https://lovable.dev/projects/lovp_0pv8shcbeh9hsbg07gspvv0ct6?utm_source=lovable-badge" id="lovable-badge-cta" rel="noopener nofollow" target="_blank">{"\n\t\t"}<span id="lovable-badge-text">Edit with</span>{"\n\t\t"}<span id="lovable-badge-logo"><svg xmlns="http://www.w3.org/2000/svg" width="52" height="16" fill="none" viewBox="0 0 52 16">{"\n  "}<path fill="#FCFBF8" fillRule="evenodd" d="M20.318 5.25c.643 0 1.206.14 1.69.418a2.81 2.81 0 0 1 1.118 1.191c.266.513.4 1.115.4 1.807s-.134 1.296-.4 1.812a2.81 2.81 0 0 1-1.118 1.193c-.484.278-1.047.418-1.69.418s-1.208-.14-1.695-.418a2.85 2.85 0 0 1-1.125-1.193c-.262-.516-.393-1.12-.393-1.812s.131-1.294.393-1.807a2.848 2.848 0 0 1 1.125-1.191c.487-.279 1.052-.418 1.695-.418Zm0 1.425c-.27 0-.504.076-.7.228-.193.147-.34.37-.443.67-.102.295-.153.66-.153 1.093 0 .435.05.801.153 1.1.102.3.25.524.443.676.196.147.43.22.7.22.27 0 .502-.073.694-.22.193-.152.341-.375.443-.67.103-.299.153-.667.153-1.106 0-.65-.112-1.145-.337-1.481a1.08 1.08 0 0 0-.953-.51ZM32.7 5.25c.61 0 1.127.1 1.549.3.422.197.74.48.953.849.217.368.325.809.325 1.32v2.704c0 .29.02.562.062.812.044.245.108.4.19.466V12h-1.935a5.895 5.895 0 0 1-.105-.684 7.745 7.745 0 0 1-.02-.228 2.293 2.293 0 0 1-.151.203c-.205.242-.47.437-.793.584-.32.143-.685.215-1.094.215-.406 0-.77-.08-1.094-.24a1.845 1.845 0 0 1-.756-.682 1.984 1.984 0 0 1-.27-1.045c0-.606.178-1.069.535-1.388.356-.324.87-.534 1.542-.633l1.125-.16c.225-.032.403-.074.534-.123a.622.622 0 0 0 .288-.196.549.549 0 0 0 .093-.327.65.65 0 0 0-.11-.367.702.702 0 0 0-.32-.27c-.14-.07-.31-.105-.51-.105-.32 0-.576.083-.768.251-.193.164-.298.39-.314.676h-1.923c.016-.434.147-.82.393-1.155.25-.34.596-.604 1.039-.792.442-.189.954-.283 1.535-.283Zm.99 3.498a.98.98 0 0 1-.215.14 2.49 2.49 0 0 1-.584.178l-.473.092c-.315.061-.553.156-.713.283-.155.127-.233.305-.233.534 0 .23.084.412.252.547.168.135.383.203.645.203s.494-.058.694-.173c.201-.118.355-.282.461-.49.11-.21.166-.448.166-.714v-.6Zm4.526-2.375c.065-.125.138-.243.221-.349.197-.25.437-.44.719-.571.282-.135.6-.203.952-.203.528 0 .988.138 1.377.412.389.275.688.67.896 1.186.21.512.314 1.12.314 1.824 0 .7-.107 1.309-.32 1.825-.213.512-.518.906-.915 1.18-.393.275-.854.412-1.383.412-.352 0-.667-.062-.946-.184a1.832 1.832 0 0 1-.7-.554 2.2 2.2 0 0 1-.234-.383V12h-1.843V3h1.862v3.373Zm1.284.296c-.274 0-.51.085-.707.253-.192.163-.338.397-.436.7a3.376 3.376 0 0 0-.148 1.05c0 .406.05.759.148 1.058.098.299.243.53.436.694.197.164.433.246.707.246.279 0 .512-.082.7-.246.193-.164.336-.395.43-.694.099-.3.148-.652.148-1.058 0-.405-.05-.757-.147-1.056-.095-.299-.238-.53-.43-.694a1.015 1.015 0 0 0-.7-.253Zm9.416-1.419c.602 0 1.136.131 1.604.393.466.262.829.643 1.086 1.143.263.5.394 1.097.394 1.794 0 .25-.002.449-.006.596H47.51c.018.288.071.538.164.75a1.3 1.3 0 0 0 .491.596c.214.13.465.196.757.196.319 0 .583-.082.792-.246.209-.167.34-.403.393-.706h1.862a2.48 2.48 0 0 1-.485 1.235 2.54 2.54 0 0 1-1.051.805c-.439.188-.949.283-1.53.283-.655 0-1.225-.125-1.708-.375a2.672 2.672 0 0 1-1.13-1.143c-.267-.508-.4-1.137-.4-1.887 0-.712.14-1.327.418-1.843a2.86 2.86 0 0 1 1.155-1.186c.491-.27 1.051-.405 1.678-.405Zm-.044 1.345c-.274 0-.516.068-.725.203a1.29 1.29 0 0 0-.479.59 2.045 2.045 0 0 0-.132.498h2.562a1.873 1.873 0 0 0-.138-.602 1.061 1.061 0 0 0-.418-.516 1.243 1.243 0 0 0-.67-.173Z" clipRule="evenodd" />{"\n  "}<path fill="#FCFBF8" d="m26.605 9.995 1.342-4.566h1.924L27.628 12h-2.07l-2.33-6.57h1.98l1.397 4.565Zm-13.013.143h2.256c1.632 0 1.421 1.837 1.418 1.861h-5.603V3h1.93v7.138Zm31.516 1.861h-1.862V3h1.862v8.999Z" />{"\n  "}<path fill="url(#a)" fillRule="evenodd" d="M2.7 3c1.492 0 2.7 1.192 2.7 2.663v1.012h.9c1.49 0 2.7 1.192 2.7 2.662S7.791 12 6.3 12H0V5.663C0 4.193 1.209 3 2.7 3Z" clipRule="evenodd" />{"\n  "}<defs><radialGradient id="a" cx="0" cy="0" r="1" gradientTransform="matrix(-1.54236 7.07838 -10.231 -2.15602 4.627 5.022)" gradientUnits="userSpaceOnUse"><stop offset=".106" stopColor="#FE7B02" /><stop offset=".394" stopColor="#FE3F21" /><stop offset=".608" stopColor="#F858BC" /><stop offset=".929" stopColor="#575ECF" /></radialGradient></defs>{"\n"}</svg>{"\n\n"}</span>{"\n\t"}</a><span id="lovable-badge-divider" aria-hidden="true" /><button onClick={() => setDismissed(true)} className="min-w-[24px]" id="lovable-badge-close" aria-label="Dismiss" title="Dismiss" type="button">{"\n\t\t"}<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 16 16" aria-hidden="true">{"\n\t\t\t"}<path d="M10.646 4.646a.5.5 0 1 1 .707.708L8.707 8l2.646 2.646a.5.5 0 1 1-.707.707L8 8.707l-2.646 2.646a.5.5 0 1 1-.708-.707L7.293 8 4.646 5.354a.5.5 0 1 1 .708-.708L8 7.293l2.646-2.647Z" />{"\n\t\t"}</svg>{"\n\t"}</button></aside>
  );
}
