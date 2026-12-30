---
title: Zig 배우기
description: Karl Seguin이 쓴 Learning Zig의 한국어 번역
source: https://www.openmymind.net/learning_zig/
---

Learning Zig에 오신 것을 환영합니다. 이 글은 Zig 프로그래밍 언어를 소개하는 입문서로, 여러분이 Zig에 익숙해지도록 돕는 것이 목표입니다. 프로그래밍 경험이 있다고 가정하지만, 어떤 언어를 써 봤는지는 상관없습니다.

Zig는 지금도 활발히 개발되고 있어서 언어와 표준 라이브러리 모두 끊임없이 바뀝니다. 이 글은 Zig 0.17을 기준으로 합니다. 다른 버전에서는 일부 코드가 제대로 실행되지 않을 수 있습니다.

> 옮긴이: 원문은 Zig 0.16에 맞춰져 있습니다. 이 번역은 [Zig 0.17 언어 레퍼런스](https://ziglang.org/documentation/0.17.1/)와 [릴리스 노트](https://ziglang.org/download/0.17.0/release-notes.html)를 대조해 고쳤고, 예제는 0.17.1로 확인했습니다. 고친 부분은 원저자가 확인한 내용이 아닙니다.

## 목차

1. [언어 개요 1부](./01-language-overview-1.md)
2. [언어 개요 2부](./02-language-overview-2.md)
3. [스타일 가이드](./03-style-guide.md)
4. [포인터](./04-pointers.md)
5. [스택 메모리](./05-stack-memory.md)
6. [힙 메모리와 할당자](./06-heap-memory.md)
7. [제네릭](./07-generics.md)
8. [Zig로 코딩하기](./08-coding-in-zig.md)
9. [맺음말](./09-conclusion.md)

## Zig 설치하기

Zig [다운로드 페이지](https://ziglang.org/download/)에는 주요 플랫폼용으로 미리 컴파일된 바이너리가 있습니다. 최신 개발 버전은 물론 정식 릴리스의 바이너리도 받을 수 있습니다. 페이지 맨 위에 있는 master는 개발 버전이니, 그 아래에서 이 글의 기준인 0.17.1을 받으세요.

압축을 풀면 여러 파일과 함께 `zig` 바이너리가 나옵니다. 별칭(alias)을 만들든 PATH에 추가하든 평소 쓰던 방식대로 설정하면 됩니다.

이제 `zig zen`과 `zig version`을 실행해 설치가 잘 됐는지 확인해 보세요. `zig version`은 `0.17.1`을 출력해야 합니다.
