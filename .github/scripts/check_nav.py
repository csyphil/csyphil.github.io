"""在仓库根目录运行。使用 GitHub ubuntu-24.04 自带的 Python 3.12 和 yq 4。"""
import json
import os
import re
import shutil
import subprocess
import tomllib
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

NAV = "data/webstack.yml"
SEARCH = "data/search.yml"
HEADER = "data/headers.yml"
counts = Counter()


def report(file, message, level="error"):
    counts[level] += 1
    # Actions 命令只使用固定文件名，正文中的换行和百分号必须转义。
    text = str(message).replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
    print(f"::{level} file={file}::{text}")


def load(file):
    proc = subprocess.run(["yq", "-o=json", ".", file], capture_output=True, text=True)
    if proc.returncode:
        report(file, proc.stderr.strip() or "无法读取 YAML")
        return []
    try:
        return rows(json.loads(proc.stdout), file, "顶层")
    except json.JSONDecodeError:
        report(file, "请使用单个 YAML 文档，检查文件是否为空或有多余的 ---")
        return []


def rows(value, file, where):
    if not isinstance(value, list) or not value:
        report(file, f"{where} 应为非空列表")
        return []
    items = []
    for i, item in enumerate(value, 1):
        if isinstance(item, dict):
            items.append(item)
        else:
            report(file, f"{where} 第 {i} 项应为一组字段，请检查缩进")
    return items


def field(item, key, file, where):
    value = item.get(key)
    if not isinstance(value, str) or not value.strip():
        report(file, f"{where} 缺少有效的 {key}，纯数字名称请加引号")
        return ""
    return value


def url_key(url, file, where):
    if not url:
        return None
    try:
        u = urlsplit(url)
        if (u.scheme not in ("https", "http") or not u.hostname or "\\" in url
                or re.search(r"[\s\x00-\x1f\x7f]", url)):
            raise ValueError
        port = u.port  # 同时验证端口范围
    except ValueError:
        report(file, f"{where} 地址无效，应以 https:// 或 http:// 开头并包含主机名")
        return None
    if (u.scheme, port) in {("http", 80), ("https", 443)}:
        port = None
    return u.scheme, u.hostname, port, u.path or "/", u.query, u.fragment


def check_nav(groups, config):
    params = config["params"]
    static = Path("themes") / config["theme"] / "static"
    folder = static / params["logosPath"]
    if not folder.is_dir():
        report("config.toml", f"找不到图标目录 {folder}")
        return
    files = {f.relative_to(folder).as_posix() for f in folder.rglob("*") if f.is_file()}
    case_map = {name.casefold(): name for name in sorted(files)}
    used, anchors, urls = set(), set(), {}
    default = params.get("defaultLogo")
    if default and not re.match(r"^https?://", default, re.I):
        fallback = static / default
        if not fallback.is_file() or (fallback.is_relative_to(folder)
                                      and fallback.relative_to(folder).as_posix() not in files):
            report("config.toml", f"默认图标不存在：{default}")
        elif fallback.is_relative_to(folder):
            used.add(fallback.relative_to(folder).as_posix())

    # 侧栏直接使用展示名的哈希作为锚点，父分类只负责展开子菜单。
    for i, group in enumerate(groups, 1):
        category = field(group, "taxonomy", NAV, f"分类 {i}")
        nested = "list" in group
        if nested and "links" in group:
            report(NAV, f"{category} 同时设置了 list 和 links，模板会忽略一部分内容")
        sections = rows(group["list"], NAV, category) if nested else [group]
        for section in sections:
            name = field(section, "term", NAV, category) if nested else category
            if name in anchors:
                report(NAV, f"分类锚点重复：{name}，侧栏无法正确定位")
            anchors.add(name)
            links = rows(section.get("links"), NAV, name)
            for j, link in enumerate(links, 1):
                counts["sites"] += 1
                where = f"{name} 第 {j} 项"
                title = field(link, "title", NAV, where)
                where = f"{name} / {title}" if title else where
                key = url_key(field(link, "url", NAV, where), NAV, where)
                if key and key in urls:
                    report(NAV, f"{where} 与 {urls[key]} 网址重复", "warning")
                elif key:
                    urls[key] = where

                logo = field(link, "logo", NAV, where)
                if re.match(r"^https?://", logo, re.I):
                    url_key(logo, NAV, where)
                elif logo in files:
                    used.add(logo)
                elif logo:
                    match = case_map.get(logo.casefold())
                    if match:
                        report(NAV, f"{where} 图标大小写错误：{logo}，应为 {match}")
                    else:
                        report(NAV, f"{where} 缺少图标 {logo}")

    unused = sorted(f for f in files - used if f.lower().endswith(
        (".webp", ".png", ".jpg", ".jpeg", ".ico", ".svg", ".gif", ".avif")))
    if unused:
        report(NAV, "当前导航未引用的图标（可保留）：" + "、".join(unused), "notice")
    counts["sections"] = len(anchors)


def check_search(groups):
    group_ids, engine_ids = set(), set()

    def identifier(item, seen, where):
        value = field(item, "id", SEARCH, where)
        if value in seen:
            report(SEARCH, f"{where} 重复的 ID：{value}")
        if value and re.search(r"\s", value):
            report(SEARCH, f"{where} ID 不允许包含空白字符")
        seen.add(value)
        return value

    for i, group in enumerate(groups, 1):
        name = field(group, "name", SEARCH, f"搜索分组 {i}")
        identifier(group, group_ids, name)
        for engine in rows(group.get("engines"), SEARCH, name):
            counts["engines"] += 1
            title = field(engine, "name", SEARCH, name)
            where = f"{name} / {title}"
            ident = identifier(engine, engine_ids, where)
            field(engine, "hint", SEARCH, where)
            url = field(engine, "url", SEARCH, where)
            if ident == "local":
                if url != "#local":
                    report(SEARCH, '本站搜索必须使用带引号的 "#local"，请勿改为外部地址')
            elif url == "#local":
                report(SEARCH, f"{where} 只有 local 可以使用 #local")
            else:
                url_key(url, SEARCH, where)
    for ident in ("google", "local"):
        if groups and ident not in engine_ids:
            report(SEARCH, f"未找到原有搜索项 {ident}，请确认是否有意移除", "warning")


def main():
    counts.clear()
    if not shutil.which("yq"):
        report(".github/workflows/hugo.yml", "检查器需要 mikefarah/yq v4，请核对运行环境")
        return 1
    try:
        with open("config.toml", "rb") as handle:
            config = tomllib.load(handle)
        check_nav(load(NAV), config)
    except (OSError, KeyError, TypeError, tomllib.TOMLDecodeError) as exc:
        report("config.toml", f"检查主题与图标路径：{exc}")
    check_search(load(SEARCH))
    for item in load(HEADER):
        name = field(item, "item", HEADER, "顶部菜单")
        if "list" in item:
            for child in rows(item["list"], HEADER, name):
                field(child, "name", HEADER, name)
                field(child, "url", HEADER, name)
        else:
            field(item, "link", HEADER, name)
    summary = (f"导航检查：{counts['sites']} 个网站，{counts['sections']} 个展示分组，"
               f"{counts['engines']} 个搜索入口。错误 {counts['error']}，"
               f"警告 {counts['warning']}，提示 {counts['notice']}。")
    print(summary)
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as handle:
            print(summary, file=handle)
    return int(counts["error"] > 0)


if __name__ == "__main__":
    raise SystemExit(main())
