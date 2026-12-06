#!/usr/bin/env python3
"""Generate code-native X covers with exact Chinese typography."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "images"
FONT_CJK = "/System/Library/Fonts/STHeiti Medium.ttc"
FONT_LATIN = "/System/Library/Fonts/Supplemental/Arial.ttf"
FONT_LATIN_BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"

CREAM = "#F4F1E8"
PAPER = "#FFFDED"
INK = "#202720"
MUTED = "#68736B"
GREEN = "#0F5942"
MINT = "#DDEDE3"
ORANGE = "#E56B3F"
LINE = "#D7DED4"


def font(size: int, cjk: bool = False, bold: bool = False) -> ImageFont.FreeTypeFont:
    if cjk:
        return ImageFont.truetype(FONT_CJK, size)
    return ImageFont.truetype(FONT_LATIN_BOLD if bold else FONT_LATIN, size)


def text(draw: ImageDraw.ImageDraw, xy: tuple[int, int], value: str, size: int,
         fill: str = INK, cjk: bool = False, bold: bool = False, spacing: int = 8) -> None:
    draw.multiline_text(xy, value, font=font(size, cjk, bold), fill=fill, spacing=spacing)


def rounded_card(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int],
                 fill: str, radius: int = 26, outline: str | None = None, width: int = 1) -> None:
    draw.rounded_rectangle(box, radius, fill=fill, outline=outline, width=width)


def draw_brand(draw: ImageDraw.ImageDraw, x: int, y: int) -> None:
    draw.rounded_rectangle((x, y, x + 52, y + 52), 14, fill=GREEN)
    draw.line([(x + 13, y + 15), (x + 26, y + 21), (x + 26, y + 36),
               (x + 13, y + 30), (x + 13, y + 15)], fill=PAPER, width=3, joint="curve")
    draw.line([(x + 39, y + 15), (x + 26, y + 21), (x + 26, y + 36),
               (x + 39, y + 30), (x + 39, y + 15)], fill=PAPER, width=3, joint="curve")
    text(draw, (x + 70, y + 2), "DSH PLUGIN", 18, INK, bold=True)
    text(draw, (x + 70, y + 27), "BUILD NOTES", 14, MUTED, bold=True)


def draw_cover() -> None:
    image = Image.new("RGB", (1600, 900), CREAM)
    draw = ImageDraw.Draw(image)
    draw_brand(draw, 70, 62)

    text(draw, (72, 178), "做一个能用的", 42, GREEN, cjk=True)
    text(draw, (72, 232), "Agent 插件", 82, INK, cjk=True)
    text(draw, (76, 342), "真正难的不是接模型", 42, INK, cjk=True)
    text(draw, (78, 411), "而是把模型放进真实任务：", 28, MUTED, cjk=True)
    text(draw, (78, 453), "模型 + 工具 + 状态 + 确认 + 恢复", 30, GREEN, cjk=True)

    rounded_card(draw, (78, 558, 786, 790), PAPER, outline=LINE)
    text(draw, (110, 586), "案例：飞书云词库", 28, INK, cjk=True)
    text(draw, (110, 632), "从提示词收藏，变成一个有边界、", 25, MUTED, cjk=True)
    text(draw, (110, 671), "可恢复、能同步的本地优先工具。", 25, MUTED, cjk=True)
    rounded_card(draw, (110, 725, 418, 766), MINT, 20)
    text(draw, (132, 735), "OPEN SOURCE · MIT", 15, GREEN, bold=True)

    rounded_card(draw, (838, 68, 1532, 832), "#17251F", 34)
    text(draw, (886, 116), "从需求到插件", 34, PAPER, cjk=True)
    text(draw, (886, 169), "5 个可复用步骤", 20, "#9FC9B1", cjk=True)

    steps = [
        ("01", "先写任务闭环", "输入 → 动作 → 状态 → 确认 → 输出"),
        ("02", "拆 Host / Client", "权限与网络在 Host，交互在 Client"),
        ("03", "隔离确定性", "AI 给建议，代码做约束"),
        ("04", "设计失败恢复", "断网、重复、损坏、认证失效"),
        ("05", "缩短安装路径", "一条命令 + 一个 20 秒 Demo"),
    ]
    y = 242
    for number, title, detail in steps:
        draw.ellipse((892, y, 946, y + 54), fill=GREEN)
        text(draw, (907, y + 15), number, 15, PAPER, bold=True)
        text(draw, (972, y + 1), title, 27, PAPER, cjk=True)
        text(draw, (972, y + 39), detail, 18, "#B8C9BF", cjk=True)
        if number != "05":
            draw.line((919, y + 57, 919, y + 90), fill="#3D5B4C", width=2)
        y += 108

    text(draw, (78, 837), "github.com/bytedd/dsh-feishu-prompt-library", 18, MUTED)
    image.save(OUT / "x-agent-plugin-cover.png", optimize=True)


def draw_checklist() -> None:
    image = Image.new("RGB", (1080, 1350), CREAM)
    draw = ImageDraw.Draw(image)
    draw_brand(draw, 64, 54)
    text(draw, (64, 150), "Agent 插件\n上线前检查", 58, INK, cjk=True)
    text(draw, (68, 300), "先别继续接模型，先检查这 5 件事", 25, MUTED, cjk=True)

    checks = [
        ("01", "任务闭环", "输入、动作、状态、确认、输出都明确"),
        ("02", "宿主边界", "文件、命令、网络与界面职责分开"),
        ("03", "AI 边界", "确定性动作不交给模型猜测"),
        ("04", "失败恢复", "断网、重复执行、认证和数据损坏有退路"),
        ("05", "真实入口", "一条安装命令、一张截图、一个短 Demo"),
    ]
    y = 380
    for number, title, detail in checks:
        rounded_card(draw, (64, y, 1016, y + 142), PAPER, 24, LINE, 2)
        draw.rounded_rectangle((94, y + 31, 168, y + 105), 18, fill=GREEN)
        text(draw, (111, y + 53), number, 22, PAPER, bold=True)
        text(draw, (196, y + 25), title, 31, INK, cjk=True)
        text(draw, (196, y + 76), detail, 21, MUTED, cjk=True)
        y += 164

    rounded_card(draw, (64, 1210, 1016, 1290), GREEN, 24)
    text(draw, (94, 1234), "模型只是其中一环，产品边界才决定能不能长期使用。", 24, PAPER, cjk=True)
    image.save(OUT / "x-agent-plugin-checklist.png", optimize=True)


if __name__ == "__main__":
    draw_cover()
    draw_checklist()
