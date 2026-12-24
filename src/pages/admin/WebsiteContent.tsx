import { useSearchParams } from "react-router";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import en from "@/content/en";
import te from "@/content/te";
import { saveSettings } from "@/actions";
import { Card, PageHead, btn, input } from "./ui";

export default function WebsiteContent() {
  const [sp] = useSearchParams();
  const { settings } = useView("admin.websiteContent");
  return (
    <div className="pb-8">
      <AdminTitle title="Website content" />
      <PageHead title="Website content" sub="Change the notice bar and the message on the home page. Changes appear on the website within a minute." />
      {sp.get("saved") && <p role="status" className="mb-4 rounded-md bg-teal-50 text-teal-800 px-4 py-3 text-sm font-semibold">Saved. The website updates within a minute.</p>}
      <Card title="Website text" className="max-w-3xl">
        <form key={JSON.stringify(settings)} action={saveSettings} className="space-y-4">
          <p className="text-[13px] text-muted">Leave a box empty to use the original text, shown in grey.</p>
          <label className="block text-sm font-semibold">Top notice bar (Telugu)<input name="noticeTe" defaultValue={settings.noticeTe} placeholder={te.brand.notice} className={`${input} w-full mt-1 font-normal`} /></label>
          <label className="block text-sm font-semibold">Top notice bar (English)<input name="noticeEn" defaultValue={settings.noticeEn} placeholder={en.brand.notice} className={`${input} w-full mt-1 font-normal`} /></label>
          <label className="block text-sm font-semibold">Founding team&apos;s message on the home page (Telugu)<textarea name="founderQuoteTe" rows={4} defaultValue={settings.founderQuoteTe} placeholder={te.home.founderQuote} className={`${input} w-full mt-1 font-normal`} /></label>
          <label className="block text-sm font-semibold">Founding team&apos;s message on the home page (English)<textarea name="founderQuoteEn" rows={4} defaultValue={settings.founderQuoteEn} placeholder={en.home.founderQuote} className={`${input} w-full mt-1 font-normal`} /></label>
          <button className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Save website text</button>
        </form>
      </Card>
    </div>
  );
}
