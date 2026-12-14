import { CrmModule } from "@/components/crm-module";

type Context = { params: Promise<{ section: string }> };

export default async function CrmModulePage({ params }: Context) {
  const { section } = await params;
  return <CrmModule section={section} />;
}
