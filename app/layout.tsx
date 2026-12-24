import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
 title: "徐州生活 · 共创地图",
 description: "在徐州街巷里选一块地方，留下你的照片、影像和声音。和街坊们一起拼出徐州生活。",
 icons: { icon: "/map-icon.svg" }
};
export default function Layout({children}:{children:React.ReactNode}) {
 return <html lang="zh-CN"><body>{children}</body></html>;
}
