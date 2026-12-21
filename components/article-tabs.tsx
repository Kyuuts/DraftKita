"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Tab ruang bimbingan: Timeline & Revisi, Bank Referensi, Progres Publish.
// Isi panel dirender di server lalu dikirim sebagai children.
export function ArticleTabs({
  timeline,
  references,
  progress,
}: {
  timeline: React.ReactNode;
  references: React.ReactNode;
  progress: React.ReactNode;
}) {
  return (
    <Tabs defaultValue="timeline" className="gap-5">
      {/* Di layar sempit tab turun ke baris baru agar tidak meluber ke kanan. */}
      <TabsList variant="line" className="h-auto w-full flex-wrap justify-start gap-x-6 gap-y-0 border-b border-border">
        <TabsTrigger value="timeline" className="h-10 flex-none px-0.5">
          Timeline &amp; Revisi
        </TabsTrigger>
        <TabsTrigger value="references" className="h-10 flex-none px-0.5">
          Bank Referensi
        </TabsTrigger>
        <TabsTrigger value="progress" className="h-10 flex-none px-0.5">
          Progres Publish
        </TabsTrigger>
      </TabsList>
      <TabsContent value="timeline" keepMounted>
        {timeline}
      </TabsContent>
      <TabsContent value="references" keepMounted>
        {references}
      </TabsContent>
      <TabsContent value="progress" keepMounted>
        {progress}
      </TabsContent>
    </Tabs>
  );
}
