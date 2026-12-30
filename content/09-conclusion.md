---
title: 맺음말
order: 9
source: https://www.openmymind.net/learning_zig/conclusion/
---

저를 "The Little $TECH Book" series의 저자로 알아보고 왜 이 글의 제목은 "The Little Zig Book"이 아닌지 궁금해하는 독자도 있을 것입니다. 사실 Zig가 "The Little" 형식에 맞는지 잘 모르겠습니다. 배경과 경험에 따라 Zig의 복잡도와 학습 곡선이 크게 달라진다는 점이 어려움 중 하나입니다. 노련한 C나 C++ programmer라면 언어를 간결하게 요약한 글로도 충분하겠지만, 그렇다면 아마 [Zig 언어 reference](https://ziglang.org/documentation/0.17.1/)를 참고할 것입니다.

이 글에서 많은 것을 다루었지만 손대지 못한 내용도 여전히 많습니다. 그렇다고 낙담하거나 부담을 느끼지는 않았으면 합니다. 모든 언어에는 여러 층이 있고, 여러분은 이제 숙달을 향해 출발할 토대와 참고 자료를 갖췄습니다. 솔직히 말해 다루지 않은 부분은 제가 설명할 만큼 잘 이해하지 못한 것들입니다. 그래도 인기 있는 HTTP server library를 비롯해 Zig로 의미 있는 것을 만들고 쓰는 데는 문제가 없었습니다.

완전히 건너뛴 것 중 한 가지는 꼭 짚고 싶습니다. 이미 알고 있겠지만, Zig는 C code와 특히 잘 어울립니다. 생태계가 아직 젊고 표준 library도 작아서 C library를 쓰는 것이 최선일 때가 있습니다. 예를 들어 Zig의 표준 library에는 정규 표현식 module이 없어서 C library를 쓰는 것이 합리적인 방법 중 하나입니다. 저도 SQLite와 DuckDB용 Zig library를 만들어 보았는데 어렵지 않았습니다. 이 글의 내용을 대체로 따라왔다면 별문제 없을 것입니다.

이 글이 도움이 되기를, 그리고 즐겁게 programming하기를 바랍니다.

## 감사의 말

이 series에 수정 사항과 의견을 보내 주신 모든 분께 감사드립니다. 특히 꼼꼼하게 교정해 주신 [Gonzalo Diethelm](https://github.com/gonzus) 님께 감사드립니다.
