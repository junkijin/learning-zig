# Zig 배우기

![AI-generated: Claude](https://img.shields.io/badge/AI--generated-Claude-d65d0e?logo=claude&logoColor=white)

사이트: https://junkijin.github.io/learning-zig/

Karl Seguin이 쓴 [Learning Zig](https://www.openmymind.net/learning_zig/)의 한국어 번역입니다. 2026년 12월 30일에 확인한 원문(Zig 0.16 기준)을 옮긴 다음 Zig 0.17에 맞게 고쳤습니다.

번역과 Zig 0.17에 맞춘 수정, 사이트 제작은 저장소 주인의 지시를 받아 Claude가 주도했습니다.

본문은 `content/`에 있는 markdown 파일이고, [`content/index.md`](./content/index.md)에서 시작합니다. Astro는 이 파일들을 읽어 사이트로 만듭니다.

```sh
npm install
npm run dev      # 개발 서버 (http://localhost:4321/learning-zig/)
npm run build    # dist/에 정적 사이트 생성
```

`trunk`에 push하면 GitHub Actions가 GitHub Pages로 배포합니다. 저장소 이름을 바꾸면 `astro.config.mjs`의 `base`도 함께 바꿔야 합니다.

## 원문과 다른 점

번역하면서 코드의 주석과 메모리 그림 속 설명도 옮겼습니다. 다른 언어 번역본 목록은 뺐고, 장마다 반복되는 안내문은 사이트 바닥글로 옮겼습니다.

### Zig 0.17에 맞게 고친 내용

[언어 레퍼런스](https://ziglang.org/documentation/0.17.1/)와 [릴리스 노트](https://ziglang.org/download/0.17.0/release-notes.html)를 대조했고, 예제는 macOS(aarch64)의 Zig 0.17.1로 확인했습니다.

| 장 | 원문 | 0.17 |
| --- | --- | --- |
| 6, 7, 8 | `std.heap.DebugAllocator` | `std.heap.SafeAllocator` (6장의 설명도 다시 씀) |
| 6 | `std.fmt.allocPrint(allocator, ...)` | `allocator.print(...)` |
| 2, 5, 6 | `std.fmt.bufPrint` | `std.mem.print` |
| 6, 8 | `builtin.mode == .Debug`, `ReleaseSmall` | `builtin.optimize == .debug`, `small` |
| 8 | `builtin.os` | `builtin.target.os` |
| 8 | `@intFromEnum` | `@backingInt` |
| 8 | `"a" ** 85` | `@splat('a')` |
| 8 | `std.builtin.Type` | `std.lang.Type` |
| 6 | 예전 `httpz` API | 0.17을 지원하는 `httpz` API |
| 8 | `build.zig.zon`의 가짜 `hash` | `fingerprint` 추가, `hash`는 Zig가 알려 주는 값 사용 |

프로그램의 출력과 에러 메시지도 0.17.1의 결과로 바꿨습니다. 8장의 원격 의존성은 원저자의 `calc.zig` 저장소가 0.17에서 빌드되지 않아, 독자가 직접 올린 저장소를 쓰도록 고쳤습니다.

### 원문의 오류를 바로잡은 내용

- 컴파일되지 않던 예제를 고쳤습니다. 2장의 `blk`, 6장의 `Game`과 이중 해제, 8장의 `Logger`와 `build.zig`(`createModule`, `addModule`), 그리고 빠진 세미콜론과 `try`입니다.
- 6장의 메모리 누수 출력은 예전 코드의 결과여서 현재 코드의 결과로 바꿨고, `ArenaAllocator`의 `free`가 아무 일도 하지 않는다는 설명을 고쳤습니다.
- 5장의 Go 설명에 남아 있던 예전 예제의 이름(`user`, `init`)을 `buf`, `classify`로, 8장에서 주소의 주인을 `user`에서 `goku`로, 2장의 `hastack`을 `haystack`으로 고쳤습니다.

## 라이선스

원문은 Karl Seguin이 썼고, [원문 저장소](https://github.com/karlseguin/blog)에 CC BY-NC-SA 4.0으로 공개되어 있습니다. 이 번역도 같은 [CC BY-NC-SA 4.0](./LICENSE)을 따릅니다. 원저자를 밝히고, 비영리로만 쓰고, 고친 내용을 공개할 때도 같은 라이선스를 써야 합니다.

사이트에 포함된 글꼴 IBM Plex와 D2Coding은 SIL Open Font License 1.1을 따릅니다. 전문은 [`public/licenses/`](./public/licenses)에 있습니다.
