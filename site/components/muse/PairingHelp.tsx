import Link from "next/link";
import { Fold } from "@/components/catalogue/Catalogue";
import catalogue from "@/components/catalogue/catalogue.module.css";
import { SDK_ESP32_README_URL, SDK_LINUX_README_URL } from "@/lib/tools/sources";
import { PairingTopics } from "./PairingTopics";

export function PairingHelp({ locale }: { locale: "ja" | "en" }) {
  const ja = locale === "ja";
  const prefix = ja ? "/ja" : "";
  return (
    <section className={catalogue.section} aria-labelledby="pairing">
      <div className={catalogue.head}>
        <h2 id="pairing">{ja ? "Muse アプリに接続できないとき" : "Can’t pair your board with Muse?"}</h2>
        <p>{ja
          ? "SDK の準備が済んだら、信頼できるネットワークで自分の端末だけを登録します。以下のメニュー名は英語表示の場合です。"
          : "After SDK setup, use a trusted network and only accept a device you recognize as yours."}</p>
        <p>{ja
          ? <>アプリの「Settings → Devices → Developer mode」で「Allow community devices」を有効にします。「Devices」に戻り「Add Device（＋）」を選びます。</>
          : <>In the Muse app, enable “Allow community devices” in Settings → Devices → Developer mode. Go back to Devices and choose Add Device (+).</>}</p>
      </div>
      <PairingTopics locale={locale}>
        <Fold level={3} id="pairing-esp32" title={ja ? "ESP32 のランプが青い。ボタンを押す？" : "The ESP32 light is blue. Should I press the button?"}>
          <p>{ja
            ? <>状態表示用の RGB ランプがある機種が対象です。オレンジでゆっくり明滅したら、アプリで自分の <code>MuseGadget-XXXXXX</code> を選びます。</>
            : <>For boards with an RGB status light, a pulsing orange light means you can select your <code>MuseGadget-XXXXXX</code> in the app.</>}</p>
          <ul>
            <li>{ja
              ? <><strong>青くゆっくり明滅</strong>　確認を求められたらペアリングボタンを短く 1 回押します。長押しは避けてください。</>
              : <><strong>Pulsing blue</strong> means confirmation is pending. When prompted, tap the pairing button once. Avoid a long press.</>}</li>
            <li>{ja
              ? <><strong>青く点灯したまま</strong>　Wi-Fi と Muse に接続中です。ボタンを押さずに待ちます。</>
              : <><strong>Steady blue</strong> means the board is connecting to Wi-Fi and Muse. Wait without pressing the button.</>}</li>
            <li>{ja
              ? <><strong>緑の点灯</strong>　接続できました。</>
              : <><strong>Green</strong> confirms the connection.</>}</li>
          </ul>
          <a href="#pairing-screen">{ja ? "画面に案内が出る場合" : "Does your board show a prompt instead?"}</a>
        </Fold>
        <Fold level={3} id="pairing-screen" title={ja ? "画面にコードが出た、またはランプがない" : "I see a code or my board has no status light"}>
          <p>{ja
            ? "画面の案内に従います。コードが表示されたら自分の Muse アプリだけに入力し、ボタン操作を求められたらその機種の確認操作を行います。"
            : "Follow the display. Enter a pairing code only in your own Muse app. If the screen requests confirmation on the board, use the control it indicates."}</p>
          <p>{ja
            ? <>Waveshare 1.75C と SenseCAP Watcher の通常の Wi-Fi 版では、アプリに <code>MuseGadget-XXXXXX</code> と表示されます。Gadget 版では 1.75C が <code>MuseGadget-W175-XXXXXX</code>、Watcher が <code>MuseGadget-SCW1-XXXXXX</code> です。末尾の 6 文字は端末ごとに異なります。</>
            : <>The normal Wi-Fi builds for the Waveshare 1.75C and SenseCAP Watcher use <code>MuseGadget-XXXXXX</code>. Their Gadget profiles use <code>MuseGadget-W175-XXXXXX</code> and <code>MuseGadget-SCW1-XXXXXX</code> respectively. Match the last six characters to your own device.</>}</p>
          <p>{ja
            ? "CrowPanel Advance には RGB 状態表示ランプがありません。画面の指示と BOOT ボタンを使います。"
            : "On the CrowPanel Advance, use the screen and BOOT button. This model has no RGB status light."}</p>
          <a href="https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/README.md">{ja ? "Meta 公式 · 機種ごとの表示名（英語）" : "Check the advertised names in Meta’s board table"}</a>
        </Fold>
        <Fold level={3} id="pairing-linux" title={ja ? "Raspberry Pi や Linux PC が一覧に出ない" : "My Raspberry Pi or Linux PC is missing from the list"}>
          <p>{ja
            ? <>インストーラーがペアリングを開始してから <strong>10 分以内</strong>に、端末に表示された名前（<code>MuseGadgetXXXXXX</code>）と同じものをアプリで選びます。</>
            : <>Within <strong>10 minutes</strong> of the installer opening pairing, match the name in the app to the one printed in your terminal (<code>MuseGadgetXXXXXX</code>).</>}</p>
          <p>{ja
            ? <>時間が過ぎたら、設定済みの Linux 端末で <code>sudo musegadget pair</code> を実行し、もう一度アプリから追加します。</>
            : <>If that window closed, run <code>sudo musegadget pair</code> on the Linux machine where you installed the SDK. Add it again in the app.</>}</p>
          <p>{ja
            ? "接続済みの端末で Wi-Fi を尋ねられたら、表示されたネットワークを選びます。パスワードの再入力は不要です。"
            : "If the app asks about Wi-Fi for this already connected machine, select the displayed network. You can leave the password out."}</p>
          <Link href={prefix + "/resources/muse-on-a-raspberry-pi#setup"}>{ja ? "Raspberry Pi の準備に戻る" : "Review the Raspberry Pi setup"}</Link>
        </Fold>
        <Fold level={3} id="pairing-reconnect" title={ja ? "ESP32 のランプが黄色や紫に変わった" : "The ESP32 light turned yellow or purple"}>
          <p>{ja
            ? "黄色の点滅なら自動で再接続中です。ゆっくり明るさが変わる黄色なら、アプリで VM のロックを解除します。"
            : "Flashing yellow means the device is reconnecting. A slow yellow pulse asks you to unlock your virtual machine in the app."}</p>
          <p>{ja
            ? "紫の点灯は未登録、紫の点滅は再登録が必要な状態です。初期化すると保存した Wi-Fi 設定や個人データが消えます。まず機種別の手順とバックアップを確認してください。"
            : "Solid purple means no device pairing. Flashing purple calls for pairing again. A reset removes saved Wi-Fi and personal data. Check the instructions and backups for your board first."}</p>
          <Link href={prefix + "/tools/does-my-board-run-muse"}>{ja ? "型番で対応状況と注意点を確認" : "Check instructions for my exact model"}</Link>
        </Fold>
      </PairingTopics>
      <div className={catalogue.links}>
        <a href={SDK_ESP32_README_URL}>{ja ? "Meta 公式 · ESP32 の接続（英語）" : "Meta’s ESP32 instructions"}</a>
        <a href={SDK_LINUX_README_URL}>{ja ? "Meta 公式 · Linux の接続（英語）" : "Meta’s Linux instructions"}</a>
      </div>
    </section>
  );
}
