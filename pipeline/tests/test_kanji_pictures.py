import pytest

from jp_pipeline.transform.kanji_pictures import parse_picture

HEAD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 109 109" data-by="ai" data-label="mặt trời">'


def test_parse_picture() -> None:
    p = parse_picture("日", HEAD + '\n<g class="s-sun w3"><path d="M1 2L3 4Z"/></g>\n</svg>')
    assert p.body == '<g class="s-sun w3"><path d="M1 2L3 4Z"></path></g>'
    assert (p.char, p.label_vi, p.source) == ("日", "mặt trời", "ai-draft")


@pytest.mark.parametrize("body", [
    "<script>x</script>", '<path d="M0 0" onclick="x"/>', '<path d="url(x)"/>', '<path class="text-ink" d="M0 0"/>',
    '<path fill="red" d="M0 0"/>', "<g>chữ</g>", "",
])
def test_rejects_unsafe_or_raw(body: str) -> None:
    with pytest.raises(ValueError):
        parse_picture("日", HEAD + body + "</svg>")


def test_requires_label_and_viewbox() -> None:
    with pytest.raises(ValueError):
        parse_picture("日", (HEAD + '<path d="M0 0"/></svg>').replace("mặt trời", ""))
    with pytest.raises(ValueError):
        parse_picture("日", (HEAD + '<path d="M0 0"/></svg>').replace("0 0 109 109", "0 0 100 100"))


def test_scene_flag() -> None:
    body = '<path d="M0 0"/></svg>'
    assert parse_picture("五", HEAD + body).scene is False
    assert parse_picture("五", HEAD.replace("data-by", 'data-scene="true" data-by') + body).scene is True
    with pytest.raises(ValueError):
        parse_picture("五", HEAD.replace("data-by", 'data-scene="yes" data-by') + body)
