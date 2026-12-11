"""Build the six illustrated maker walkthroughs from the published Blender stills.

Requires Python with Pillow, FFmpeg, ffprobe and macOS say with Samantha/Kyoko.
Run from any directory: python scripts/media/maker-demos.py [pico|sticky|waveshare] [en|ja].
The controls on screen are explanatory drawings. No footage comes from physical hardware.
"""
from functools import lru_cache
from pathlib import Path
import math
import subprocess
import sys
import tempfile
import unicodedata
import wave

from PIL import Image, ImageDraw, ImageFont, ImageOps

PUBLIC = Path(__file__).resolve().parents[2] / "site/public/renders"
SIZE = 960
FPS = 12
INK, PAPER = "#142724", "#f1efe4"
DARK, MUTED = "#1a302b", "#c2d2c5"
FONT_ROOT = Path("/System/Library/Fonts")
PROJECTS = {
    "pico": ("clockworkpi-picocalc", "ClockworkPi PicoCalc", "#aee89a"),
    "sticky": ("seeed-reterminal-sticky", "reTerminal Sticky", "#e5bf72"),
    "waveshare": ("waveshare-esp32-s3-touch-lcd-4-3b", "Waveshare · 4.3B", "#89cdf3"),
}

# Each scene contains its visible heading and spoken/captioned instruction.
SCENES = {
    ("pico", "en"): [
        ("Run a pocket bar chart", "On a PicoCalc with Pico 1 H and PicoMite BASIC, turn four numbers into a portable chart."),
        ("Run the file from SD", "Copy BARS.BAS to the root of the SD card. At the BASIC prompt, run the file from drive B."),
        ("Check the four rows", "The chart should print three, seven, five and nine hashes. Each hash stands for one unit."),
        ("Change one value", "Change the first value in the DATA line from three to six, save, and run again. Row A should now have six hashes."),
    ],
    ("pico", "ja"): [
        ("手のひらで棒グラフを作る", "ピコカルクで、4つの数値を棒グラフにします。ピコ・ワン・エイチとピコマイト・ベーシックを使う例です。"),
        ("SDカードから実行する", "サンプルをSDカードの一番上に保存します。ベーシックの画面で、表示されたコマンドを入力して実行します。"),
        ("4行の結果を確認する", "記号の数が、上から3個、7個、5個、9個なら成功です。記号ひとつが、数値の1に当たります。"),
        ("最初の値を変えてみる", "データ行で、最初の値を3から6に変えて保存します。もう一度実行して、Aの行に記号が6個出ることを確認します。"),
    ],
    ("sticky", "en"): [
        ("Switch a lamp from e-paper", "Jahir Fiquitiva’s Sticky CrossNext turns a magnetic reTerminal Sticky into a Home Assistant control."),
        ("Prepare the microSD card", "With compatible firmware installed, put your local Home Assistant address and token in the private configuration file on the card."),
        ("Choose one lamp", "On the Sticky, open Apps, then Home Assistant. Select one lamp in the picker and tap the check at the upper right."),
        ("Tap and check the lamp", "Tap the outlined lamp tile. It fills when on. Turn the lamp off in Home Assistant and tap Refresh on the Sticky to check both sides."),
    ],
    ("sticky", "ja"): [
        ("電子ペーパーで照明を操作", "ジャヒール・フィキティバさんのファームウェアで、マグネット式の端末から、ホームアシスタントの照明を操作します。"),
        ("microSDカードを準備", "対応するファームウェアを確認します。カードの設定ファイルに、自宅のホームアシスタントのアドレスとトークンを保存します。"),
        ("照明をひとつ選ぶ", "本体のアプリ一覧からホームアシスタントを開きます。照明をひとつ選び、右上のチェックをタップします。"),
        ("点灯と消灯を確かめる", "枠だけのタイルを押すと、点灯時は塗りつぶしになります。ホームアシスタントで消灯して、本体のリフレッシュを押し、表示を確認します。"),
    ],
    ("waveshare", "en"): [
        ("Build a desktop status panel", "MinimalPulse’s ClawPal turns Waveshare’s four-point-three B touchscreen into a status and media panel for a Windows PC."),
        ("Check the B revision", "Match the module to SKU 27848. During setup, keep the full device backup selected. Follow the guide to pair over two-point-four gigahertz Wi-Fi."),
        ("Open PC Monitor", "Start the Windows companion and open PC Monitor on the device. Look for fresh CPU and memory readings from your computer."),
        ("Pause a track from the panel", "Play the Desk check track on Windows and open Media on the panel. Tap pause and check that playback stops on the computer."),
    ],
    ("waveshare", "ja"): [
        ("卓上のPCモニターを作る", "ウェーブシェアの4.3Bとクローパルで、ウィンドウズの状態や音楽の再生を卓上パネルから確認します。"),
        ("末尾のBと品番を確認", "品番は27848です。設定では端末全体のバックアップを選んだままにして、手順に沿って2.4ギガヘルツのワイファイで接続します。"),
        ("PC Monitor を開く", "ウィンドウズ側のアプリを起動し、端末でピーシーモニターを開きます。自分のパソコンのCPUとメモリーの値が表示されるか確認します。"),
        ("パネルから一時停止する", "パソコンでテスト曲のデスクチェックを再生し、端末でメディアを開きます。一時停止を押し、パソコン側でも曲が止まったことを確認します。"),
    ],
}


@lru_cache(maxsize=100)
def font(size, lang="en", weight="regular"):
    if weight == "mono":
        path = FONT_ROOT / "Menlo.ttc"
    elif lang == "ja":
        number = 6 if weight == "bold" else 4
        path = FONT_ROOT / unicodedata.normalize("NFD", f"ヒラギノ角ゴシック W{number}.ttc")
    else:
        path = FONT_ROOT / "Supplemental" / ("Arial Bold.ttf" if weight == "bold" else "Arial.ttf")
    return ImageFont.truetype(str(path), size)


def text(draw, x, y, copy, size, color=INK, lang="en", weight="regular", max_width=860):
    face = font(size, lang, weight)
    while draw.textlength(copy, font=face) > max_width and size > 19:
        size -= 1
        face = font(size, lang, weight)
    draw.text((x, y), copy, font=face, fill=color, anchor="lt")


def button(draw, box, label, lang="en", filled=False):
    x, y, right, bottom = box
    fg, bg = (PAPER, INK) if filled else (INK, PAPER)
    draw.rounded_rectangle(box, radius=14, fill=bg, outline=INK, width=3)
    face = font(32, lang, "bold")
    draw.text(((x+right)//2, (y+bottom)//2), label, font=face, fill=fg, anchor="mm")


def pulse(draw, x, y, phase):
    if 0 <= phase <= 1:
        radius = 18 + int(22*phase)
        draw.ellipse((x-radius, y-radius, x+radius, y+radius), outline="#cf6037", width=5)


def card(draw, box, fill=DARK):
    draw.rounded_rectangle(box, radius=22, fill=fill)


def lcd(draw):
    card(draw, (55, 246, 905, 760), "#1b322c")
    draw.line((92, 324, 868, 324), fill="#475b50", width=2)
    text(draw, 93, 277, "PicoMite BASIC", 29, "#a4c19e", weight="mono")


def chart(draw, x, y, values, reveal):
    for i, value in enumerate(values):
        if reveal >= i:
            text(draw, x, y+i*61, f"{chr(65+i)} " + "#"*value, 44, "#d4edac", weight="mono")


def draw_pico(draw, scene, t, lang):
    lcd(draw)
    if scene == 1:
        text(draw, 94, 370, "B:/", 42, "#9cae99", weight="mono")
        text(draw, 94, 445, "BARS.BAS", 63, "#f3f4db", weight="mono")
        draw.line((94, 580, 868, 580), fill="#475b50", width=2)
        command = '> RUN "B:/BARS.BAS"'
        text(draw, 94, 634, command[:max(1, int(48*t))], 41, "#c6ef99", weight="mono")
    if scene == 2:
        text(draw, 94, 363, "POCKET BAR CHART", 43, "#fcf7da", weight="mono")
        chart(draw, 95, 439, [3,7,5,9], int(7*t))
    if scene == 3:
        text(draw, 94, 365, "DATA " + ("3" if t < .28 else "6") + ",7,5,9", 45, "#fcf7da", weight="mono")
        draw.line((94, 443, 868, 443), fill="#475b50", width=2)
        chart(draw, 96, 472, [6,7,5,9], int(10*max(0,t-.27)))


def draw_sticky(draw, scene, t, lang):
    ja = lang == "ja"
    card(draw, (55, 246, 905, 760), "#dee4d6")
    if scene == 1:
        text(draw, 92, 285, "microSD", 35, weight="bold")
        text(draw, 92, 370, "/homeassistant/config.json", 46, weight="mono", max_width=775)
        draw.line((92,463,865,463), fill="#91a899", width=2)
        text(draw, 92, 501, "サーバー" if ja else "Server", 30, lang=lang)
        text(draw, 430, 498, "Local URL", 40, weight="mono")
        text(draw, 92, 611, "トークン" if ja else "Token", 30, lang=lang)
        text(draw, 430, 610, "••••••••", 43, weight="mono")
    if scene == 2:
        text(draw, 91, 283, "Apps  /  Home Assistant", 45, weight="bold")
        draw.line((93,365,866,365), fill=INK, width=3)
        text(draw, 93, 402, "照明を選択" if ja else "Select a light", 37, lang=lang)
        on = t > .35
        button(draw, (93, 493, 710, 605), "Desk lamp", filled=on)
        draw.rounded_rectangle((754,380,860,468),radius=14,fill=PAPER,outline=INK,width=3)
        draw.line([(785,425),(801,441),(831,407)],fill=INK,width=7,joint="curve")
        pulse(draw, 638, 562, (t-.25)*5)
        pulse(draw, 817, 433, (t-.68)*5)
    if scene == 3:
        text(draw, 92, 282, "Home Assistant", 52, weight="bold")
        on = .25 < t < .76
        button(draw, (94,404,785,566), "Desk lamp", filled=on)
        pulse(draw, 643, 510, (t-.22)*5)
        button(draw, (94,622,368,713), "REFRESH")
        pulse(draw, 286, 675, (t-.72)*5)
        text(draw, 441, 651, "ON" if on else "OFF", 50, weight="mono")


def draw_waveshare(draw, scene, t, lang):
    ja = lang == "ja"
    card(draw, (55,246,905,760), "#192e39")
    if scene == 1:
        text(draw, 94, 289, "WAVESHARE", 31, "#aad2df", weight="mono")
        text(draw, 94, 380, "ESP32-S3-Touch-LCD-4.3B", 49, "#eaf5ef", weight="bold", max_width=765)
        text(draw, 94, 475, "SKU 27848", 43, "#acd7e6", weight="mono")
        draw.line((94,563,865,563), fill="#56717d", width=2)
        text(draw, 94, 614, "Windows x64   /   2.4 GHz Wi-Fi", 35, "#eaf5ef", weight="mono", max_width=765)
    if scene == 2:
        text(draw, 92, 288, "PC Monitor", 50, "#eaf5ef", weight="bold")
        for i,(label,n) in enumerate([("CPU", 22),("MEM", 54)]):
            y=420+i*135
            value=n+int(3*math.sin(t*12+i))
            text(draw,94,y,label,38,"#bdced3",weight="mono")
            text(draw,706,y,f"{value}%",38,"#e6f4f7",weight="mono")
            draw.rounded_rectangle((94,y+61,853,y+83),11,fill="#354c58")
            draw.rounded_rectangle((94,y+61,94+int(7.59*value),y+83),11,fill="#84c9d9")
    if scene == 3:
        text(draw, 93, 287, "Media", 56, "#f3f5ee", weight="bold")
        text(draw, 93, 386, "Desk check  /  Hackshop", 42, "#aeccd5", lang)
        x,y=161,530
        draw.ellipse((x-57,y-57,x+57,y+57),fill="#aadce7")
        if t<.42:
            for dx in (-17, 6): draw.rectangle((x+dx,y-23,x+dx+11,y+23),fill=INK)
        else:
            draw.polygon([(x-14,y-23),(x+24,y),(x-14,y+23)],fill=INK)
        pulse(draw,204,556,(t-.40)*4)
        state = ("再生中" if ja else "Playing") if t < .42 else ("一時停止" if ja else "Paused")
        text(draw,272,511,state,51,"#edf9f2",lang,"bold")
        draw.line((93,644,863,644), fill="#56717d", width=2)
        text(draw,93,684, "Windows PC", 33, "#bdced3", weight="mono")


def scene_frame(device, lang, scene, t, hero):
    ja = lang == "ja"
    _, model, accent = PROJECTS[device]
    image = Image.new("RGB",(SIZE,SIZE),PAPER)
    draw = ImageDraw.Draw(image)
    draw.rectangle((0,0,SIZE,19),fill=accent)
    text(draw,55,58,"hackshop",32,weight="bold")
    text(draw,237,61,model,29,weight="mono",max_width=650)
    title=SCENES[(device,lang)][scene][0]
    text(draw,55,130,title,62,lang=lang,weight="bold")
    if scene==0:
        # Use the whole Blender composition so controls and physical context survive.
        crop=ImageOps.contain(hero,(850,580),Image.Resampling.LANCZOS)
        image.paste(crop,((SIZE-crop.width)//2,232+(580-crop.height)//2))
    else:
        {"pico":draw_pico,"sticky":draw_sticky,"waveshare":draw_waveshare}[device](draw,scene,t,lang)
    draw.line((55,834,905,834),fill="#9dac9e",width=2)
    label=("Blenderによる機器イメージ" if ja else "Blender concept render") if scene==0 else (
        "画面と操作のシミュレーション" if ja else "Illustrated controls · simulated display")
    text(draw,55,868,label,25,lang=lang)
    for idx in range(4):
        xx=750+idx*40
        draw.rounded_rectangle((xx,877,xx+29,884),radius=3,fill=INK if idx==scene else "#b4c4b6")
    return image


def run(*args):
    subprocess.run(list(map(str,args)), check=True)


def voiceover(temp, device, lang):
    segments=[]
    combined=bytearray()
    rate=24000
    voice="Kyoko" if lang=="ja" else "Samantha"
    speed=215 if lang=="ja" else 177
    for i,(_,copy) in enumerate(SCENES[(device,lang)]):
        aiff, wav = temp/f"{i}.aiff",temp/f"{i}.wav"
        run("say","-v",voice,"-r",speed,"-o",aiff,copy)
        run("ffmpeg","-y","-loglevel","error","-i",aiff,"-ac","1","-ar",rate,wav)
        with wave.open(str(wav),"rb") as f: samples=f.readframes(f.getnframes())
        # Align the audio and video transitions to an exact frame boundary.
        leading=round(rate*.17)
        frames=math.ceil((leading+len(samples)//2+rate*.26)*FPS/rate)
        total=frames*rate//FPS
        combined.extend(b"\0\0"*leading+samples+b"\0\0"*(total-leading-len(samples)//2))
        segments.append(frames)
    with wave.open(str(temp/"narration.wav"),"wb") as f:
        f.setparams((1,2,rate,0,"NONE","not compressed"))
        f.writeframes(combined)
    return segments


def stamp(seconds):
    ms=round(seconds*1000)
    return f"00:{ms//60000:02d}:{ms//1000%60:02d}.{ms%1000:03d}"


def render(device, lang):
    output=PUBLIC/PROJECTS[device][0]
    hero=Image.open(output/"hero.webp").convert("RGB")
    with tempfile.TemporaryDirectory() as folder:
        temp=Path(folder)
        frames=voiceover(temp,device,lang)
        if sum(frames)/FPS>45: raise ValueError(f"{device}/{lang} exceeds 45 seconds: {sum(frames)/FPS}")
        cmd=["ffmpeg","-y","-loglevel","error","-f","rawvideo","-pix_fmt","rgb24","-s",f"{SIZE}x{SIZE}","-r",str(FPS),"-i","-","-i",str(temp/"narration.wav"),"-c:v","libx264","-preset","veryfast","-threads","4","-crf","20","-r","24","-pix_fmt","yuv420p","-c:a","aac","-b:a","80k","-movflags","+faststart",str(output/f"demo-{lang}.mp4")]
        start=0
        captions=["WEBVTT",""]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as encoder:
            for idx,count in enumerate(frames):
                cover=scene_frame(device,lang,idx,0,hero).tobytes() if idx==0 else None
                for f in range(count):
                    frame=cover or scene_frame(device,lang,idx,f/max(1,count-1),hero).tobytes()
                    encoder.stdin.write(frame)
                end=start+count/FPS
                captions.extend([f"{stamp(start)} --> {stamp(end)}",SCENES[(device,lang)][idx][1],""])
                start=end
            encoder.stdin.close()
            if encoder.wait(): raise RuntimeError("Video encoding failed")
        (output/f"demo-{lang}.vtt").write_text("\n".join(captions),encoding="utf-8")
        print(f"{device}/{lang} {start:.2f}s",flush=True)


if __name__ == "__main__":
    for device in ([sys.argv[1]] if len(sys.argv)>1 else PROJECTS):
        for language in ([sys.argv[2]] if len(sys.argv)>2 else ("en","ja")):
            render(device,language)
