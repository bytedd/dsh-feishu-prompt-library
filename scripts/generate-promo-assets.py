#!/usr/bin/env python3
"""Generate GitHub and marketplace promotion assets from the real plugin screenshot."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[1]
IMAGES = ROOT / "docs" / "images"
SCREENSHOT = IMAGES / "feishu-prompt-library-preview.png"
FONT_REGULAR = "/System/Library/Fonts/SFNS.ttf"
FONT_BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
FONT_CJK = "/System/Library/Fonts/STHeiti Medium.ttc"

CREAM = "#F5F2E8"
PAPER = "#FFFDED"
INK = "#202720"
MUTED = "#69736B"
GREEN = "#0F5942"
MINT = "#DDEDE3"


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REGULAR, size)


def rounded_mask(size: tuple[int, int], radius: int) -> Image.Image:
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), radius, fill=255)
    return mask


def draw_text(draw: ImageDraw.ImageDraw, xy: tuple[int, int], text: str, size: int,
              fill: str = INK, bold: bool = False) -> None:
    selected = ImageFont.truetype(FONT_CJK if any(ord(char) > 127 for char in text) else
                                  (FONT_BOLD if bold else FONT_REGULAR), size)
    draw.multiline_text(xy, text, font=selected, fill=fill, spacing=8)


def draw_icon() -> None:
    scale = 4
    size = 512
    image = Image.new("RGBA", (size * scale, size * scale), CREAM)
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((36 * scale, 36 * scale, 476 * scale, 476 * scale),
                           radius=112 * scale, fill=GREEN)
    width = 20 * scale
    left = [(154 * scale, 170 * scale), (247 * scale, 208 * scale), (247 * scale, 364 * scale),
            (154 * scale, 326 * scale), (154 * scale, 170 * scale)]
    right = [(358 * scale, 170 * scale), (265 * scale, 208 * scale), (265 * scale, 364 * scale),
             (358 * scale, 326 * scale), (358 * scale, 170 * scale)]
    draw.line(left, fill=PAPER, width=width, joint="curve")
    draw.line(right, fill=PAPER, width=width, joint="curve")
    image = image.resize((size, size), Image.Resampling.LANCZOS)
    image.save(IMAGES / "icon-512.png", optimize=True)


def draw_phone_shape(image: Image.Image) -> Image.Image:
    image = image.resize((700, 560), Image.Resampling.LANCZOS)
    frame = Image.new("RGBA", (732, 592), (0, 0, 0, 0))
    shadow = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle((18, 24, 724, 586), 24, fill=(20, 36, 28, 55))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    frame.alpha_composite(shadow)
    screenshot_layer = Image.new("RGBA", (724, 584), (0, 0, 0, 0))
    screenshot_layer.paste(image, (12, 12))
    screenshot_layer.putalpha(rounded_mask((724, 584), 22))
    frame.alpha_composite(screenshot_layer)
    return frame


def draw_social_preview() -> None:
    image = Image.new("RGB", (1280, 640), CREAM)
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((55, 48, 604, 592), 34, fill=PAPER, outline="#DDE2D7", width=2)

    draw.rounded_rectangle((92, 82, 164, 154), 20, fill=GREEN)
    draw.line([(109, 105), (127, 114), (127, 134), (109, 125), (109, 105)],
              fill=PAPER, width=4, joint="curve")
    draw.line([(147, 105), (129, 114), (129, 134), (147, 125), (147, 105)],
              fill=PAPER, width=4, joint="curve")
    draw_text(draw, (181, 88), "飞书云词库", 40, INK, True)
    draw_text(draw, (181, 133), "FEISHU PROMPT LIBRARY", 15, MUTED, True)

    draw_text(draw, (92, 200), "Prompts,\ninside your\nAI workflow.", 53, INK, True)
    draw_text(draw, (95, 389), "Search. Copy. Keep the formatting.\nSync to Feishu Base in the background.",
              22, MUTED)

    pills = [("⌘ K", 95), ("LOCAL FIRST", 195), ("FEISHU + LARK", 357)]
    for label, x in pills:
        draw.rounded_rectangle((x, 488, x + (82 if x == 95 else 146), 532), 22, fill=MINT)
        draw_text(draw, (x + 20, 500), label, 15, GREEN, True)

    draw_text(draw, (95, 555), "OPEN SOURCE · macOS / Windows / Linux", 14, MUTED, True)

    screenshot = draw_phone_shape(Image.open(SCREENSHOT).convert("RGBA"))
    image.paste(screenshot, (535, 24), screenshot)
    image.save(IMAGES / "social-preview.png", optimize=True)


def draw_market_screenshot(filename: str, crop: tuple[int, int, int, int], label: str) -> None:
    image = Image.open(SCREENSHOT).convert("RGBA")
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    x0, y0, x1, y1 = crop
    draw.rounded_rectangle((x0, y0, x1, y1), 12, outline=GREEN, width=5)
    banner_width = max(330, int(draw.textlength(label, font=font(23, True))) + 52)
    banner_y = max(14, y0 - 62)
    draw.rounded_rectangle((x0, banner_y, x0 + banner_width, banner_y + 46), 13, fill=GREEN)
    draw_text(draw, (x0 + 18, banner_y + 10), label, 21, PAPER, True)
    image.alpha_composite(overlay)
    image.convert("RGB").save(IMAGES / filename, optimize=True)


def draw_demo_frame(source: Image.Image, crop: tuple[int, int, int, int],
                    title: str, detail: str) -> Image.Image:
    image = source.crop(crop).resize((960, 768), Image.Resampling.LANCZOS).convert("RGBA")
    shade = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(shade)
    draw.rounded_rectangle((34, 30, 692, 144), 24, fill=(15, 89, 66, 236))
    draw_text(draw, (58, 47), title, 27, PAPER, True)
    draw_text(draw, (59, 91), detail, 18, "#D7E9DD")
    image.alpha_composite(shade)
    return image.convert("RGB")


def draw_demo_gif() -> None:
    source = Image.open(SCREENSHOT).convert("RGB")
    width, height = source.size
    frames = [
        draw_demo_frame(source, (0, 0, width, height),
                        "A prompt library inside DSH", "Open it from the sidebar · local data loads first"),
        draw_demo_frame(source, (210, 0, 870, 528),
                        "Find any prompt with ⌘ K", "Search titles, body text and tags"),
        draw_demo_frame(source, (252, 205, 1100, 884),
                        "Copy straight back into the model", "Formatting stays intact · edit only when you need to"),
        draw_demo_frame(source, (0, 548, 496, 900),
                        "Sync to Feishu Base", "Changes mirror in the background · the page stays responsive"),
    ]
    frames[0].save(
        IMAGES / "demo-overview.gif",
        save_all=True,
        append_images=frames[1:],
        duration=[2600, 2500, 2500, 2800],
        loop=0,
        optimize=True,
        disposal=2,
    )


def main() -> None:
    IMAGES.mkdir(parents=True, exist_ok=True)
    draw_icon()
    draw_social_preview()
    draw_market_screenshot(
        "market-search-copy.png", (252, 15, 836, 525),
        "Search, then copy in one click",
    )
    draw_market_screenshot(
        "market-feishu-sync.png", (18, 688, 229, 900),
        "Background sync to Feishu Base",
    )
    draw_demo_gif()


if __name__ == "__main__":
    main()
