---
title: Stack Memory
order: 5
source: https://www.openmymind.net/learning_zig/stack_memory/
---

pointer를 파고들면서 변수, data, memory가 어떤 관계인지 알 수 있었습니다. memory가 어떤 모습인지는 감을 잡아 가고 있지만, data를, 나아가 memory를 어떻게 관리하는지는 아직 이야기하지 않았습니다. 잠깐 실행되는 간단한 script라면 상관없을 것입니다. laptop에도 32GB memory가 들어가는 시대이니, program을 시작해 file을 읽고 HTTP 응답을 parsing하느라 RAM을 수백 megabyte 쓰고, 멋진 일을 한 다음 종료하면 그만입니다. program이 종료되면 OS는 그 program에 준 memory를 이제 다른 곳에 써도 된다는 것을 압니다.

하지만 며칠, 몇 달, 심지어 몇 년씩 실행되는 program이라면 memory는 한정된 귀중한 자원이고, 같은 computer에서 실행되는 다른 process도 탐낼 만합니다. program이 종료될 때까지 memory 해제를 미룰 수는 없습니다. 더는 쓰지 않는 data를 찾아 memory를 해제하는 것이 바로 garbage collector의 주된 일입니다. Zig에서는 여러분이 garbage collector입니다.

여러분이 작성하는 program은 대부분 세 가지 memory "영역"을 씁니다. 첫 번째는 전역 공간으로, 문자열 literal을 비롯한 program의 상수가 여기에 저장됩니다. 전역 data는 모두 binary에 들어 있고, compile time에(따라서 runtime에도) 완전히 알려져 있으며, 불변입니다. 이 data는 program이 살아 있는 내내 존재하고 memory를 더 쓰거나 덜 쓰는 일도 없습니다. binary 크기에 미치는 영향만 빼면 전혀 걱정할 필요가 없습니다.

두 번째 memory 영역은 이 장의 주제인 call stack입니다. 세 번째 영역은 다음 장의 주제인 heap입니다.

> memory 영역 사이에 실제로 물리적인 차이가 있는 것은 아닙니다. OS와 실행 file이 만들어 낸 개념입니다.

## Stack Frames

지금까지 본 data는 모두 binary의 전역 data 영역에 저장된 상수이거나 지역 변수였습니다. "지역"이란 변수를 선언한 scope 안에서만 유효하다는 뜻입니다. Zig의 scope는 중괄호 `{ ... }`로 시작하고 끝납니다. 함수 매개변수를 포함한 변수 대부분의 scope는 함수이거나 `if` 같은 제어 흐름 block입니다. 하지만 앞에서 보았듯이 block을 마음대로 만들 수 있으므로 scope도 마음대로 만들 수 있습니다.

앞 장에서 `main`과 `levelUp` 함수의 memory를 그려 보았습니다. 각각 `User`를 하나씩 가지고 있습니다.

```text
main: user ->    -------------  (id: 1043368d0)
                 |     1     |
                 -------------  (power: 1043368d8)
                 |    100    |
                 -------------  (name.len: 1043368dc)
                 |     4     |
                 -------------  (name.ptr: 1043368e4)
                 | 1182145c0 |-------------------------
levelUp: user -> -------------  (id: 1043368ec)       |
                 |     1     |                        |
                 -------------  (power: 1043368f4)    |
                 |    100    |                        |
                 -------------  (name.len: 1043368f8) |
                 |     4     |                        |
                 -------------  (name.ptr: 104336900) |
                 | 1182145c0 |-------------------------
                 -------------                        |
                                                      |
                 .............  빈 공간               |
                 .............  또는 다른 data        |
                                                      |
                 -------------  (1182145c0)        <---
                 |    'G'    |
                 -------------
                 |    'o'    |
                 -------------
                 |    'k'    |
                 -------------
                 |    'u'    |
                 -------------
```

`levelUp`이 `main` 바로 뒤에 있는 데는 이유가 있습니다. 이것이 (단순화한) call stack이기 때문입니다. program이 시작되면 `main`과 그 지역 변수가 call stack에 쌓입니다. `levelUp`을 호출하면 매개변수와 지역 변수가 call stack에 쌓입니다. 중요한 점은 `levelUp`이 반환되면 stack에서 빠진다는 것입니다. `levelUp`이 반환되고 제어가 `main`으로 돌아온 뒤의 call stack은 다음과 같습니다.

```text
main: user ->    -------------  (id: 1043368d0)
                 |     1     |
                 -------------  (power: 1043368d8)
                 |    100    |
                 -------------  (name.len: 1043368dc)
                 |     4     |
                 -------------  (name.ptr: 1043368e4)
                 | 1182145c0 |-------------------------
                 -------------
                                                      |
                 .............  빈 공간               |
                 .............  또는 다른 data        |
                                                      |
                 -------------  (1182145c0)        <---
                 |    'G'    |
                 -------------
                 |    'o'    |
                 -------------
                 |    'k'    |
                 -------------
                 |    'u'    |
                 -------------
```

함수를 호출하면 그 함수의 stack frame 전체가 call stack에 쌓입니다. 모든 type의 크기를 알아야 하는 이유 중 하나입니다. (상수 문자열 literal이 아니라면) 해당 code가 실행되기 전까지는 사용자의 이름이 얼마나 긴지 알 수 없습니다. 하지만 함수에 `User`가 있고, 다른 field 외에 `name.len`에 8byte, `name.ptr`에 8byte가 필요하다는 것은 압니다.

함수가 반환되면 call stack에 마지막으로 쌓인 그 함수의 stack frame이 빠집니다. 여기서 놀라운 일이 일어납니다. `levelUp`이 쓰던 memory가 자동으로 해제된 것입니다! 엄밀히 따지면 그 memory를 OS에 돌려줄 수도 있겠지만, 제가 아는 한 call stack을 실제로 줄이는 구현은 없습니다(필요할 때 동적으로 늘리기는 합니다). 그래도 `levelUp`의 stack frame을 저장하던 memory는 이제 우리 process 안에서 다른 stack frame에 쓸 수 있습니다.

> 일반적인 program에서는 call stack이 꽤 커질 수 있습니다. 보통 program이 사용하는 framework와 library code가 겹치다 보면 함수 호출이 깊게 중첩됩니다. 대개는 문제가 되지 않지만, 가끔 stack overflow error를 만난 적이 있을 것입니다. call stack의 공간이 바닥났을 때 생기는 error입니다. 대부분 자기 자신을 호출하는 재귀 함수에서 일어납니다.

전역 data와 마찬가지로 call stack도 OS와 실행 file이 관리합니다. program이 시작될 때, 그리고 그 뒤로 thread를 시작할 때마다 call stack이 만들어집니다(크기는 보통 OS에서 설정할 수 있습니다). call stack은 program이 살아 있는 동안 존재하고, thread의 call stack은 그 thread가 살아 있는 동안 존재합니다. program이나 thread가 종료되면 call stack도 해제됩니다. 전역 data 영역에는 program의 모든 전역 data가 들어 있지만, call stack에는 현재 실행 중인 함수 계층의 stack frame만 들어 있습니다. 그래서 memory를 효율적으로 쓰고, stack frame을 쌓고 빼는 일도 간단합니다.

## Dangling Pointers

call stack은 단순하고 효율적이라는 점에서 훌륭합니다. 하지만 무섭기도 합니다. 함수가 반환되면 그 함수의 지역 data에는 접근할 수 없게 됩니다. **지역** data이니 당연해 보이지만 심각한 문제를 일으킬 수 있습니다. 다음 code를 봅시다.

```zig
const std = @import("std");

pub fn main() !void {
    std.debug.print("{s}\n", .{try classify(9000)});
}

fn classify(power_level: u32) ![]const u8 {
    var buf: [20]u8 = undefined;
    return std.mem.print(&buf, "over: {d}\n", .{power_level});
}
```

얼핏 보면 `over: 9000\n`이 출력되리라 기대할 만합니다. 하지만 Apple Silicon Mac에서 Zig 0.17.1로 실행하면 `@memcpy arguments alias`라는 panic이 발생합니다. build 방식에 따라서도 결과가 달라집니다. `zig run -Osmall learning.zig`로 실행하면 깨진 글자가 나오고, `zig run -Ofast learning.zig`로 실행하면 멀쩡하게 `over: 9000`이 나옵니다. 여러분의 결과는 또 다를 수 있습니다. 문제는 `std.mem.print`가 전달받은 buffer(`&buf`)에 문자열을 쓰고 slice를 반환한다는 것입니다. 이 slice는 `classify`에서 `main`으로 반환되지만, slice가 가리키는 `buf`는 함수의 지역 변수입니다. 이처럼 유효하지 않은 memory를 참조하는 pointer를 dangling pointer라고 합니다. 수많은 segfault의 원인입니다.

stack frame이 call stack에서 빠지면 그 memory를 가리키던 참조는 모두 무효가 됩니다. 그 memory에 접근한 결과는 정의되어 있지 않습니다. 엉뚱한 data가 나오거나 program이 비정상 종료될 가능성이 큽니다. `-Ofast`의 결과처럼 때로는 여전히 동작할 수도 있습니다. 물리적인 memory가 사라진 것은 아니고, 아무도 값을 바꾸지 않았을 수도 있으니까요. 하지만 "정의되지 않았다"는 말이 바로 그런 뜻입니다. 무엇이든 될 수 있습니다.

이런 bug가 까다로운 이유 하나는 garbage collector가 있는 언어에서는 위 code에 아무 문제가 없다는 점입니다. 예를 들어 Go라면 지역 변수 `buf`가 자신의 scope인 `classify` 함수보다 오래 살아남는다는 것을 알아채고, 필요한 동안 계속 유효하도록 보장합니다(Go가 이를 어떻게 하는지는 구현 세부 사항이지만, 다음 장의 주제인 heap으로 data를 옮기는 등 몇 가지 방법이 있습니다).

유감스럽게도 찾아내기 어려운 bug일 수 있다는 점도 문제입니다. 위 예제에서는 `std.mem.print`가 어떻게 동작하는지만 알면(사실 달리 어떻게 동작할 수 있겠습니까?) 지역 변수의 주소를 반환하고 있다는 것이 분명합니다. 하지만 이런 동작은 중첩된 함수와 복잡한 data type 속에 숨을 수 있습니다. 완성되지 않은 다음 code에서 문제가 될 만한 곳이 보이나요?

```zig
fn read() ![]const u8 {
	const input = try readUserInput();
	return Parser.parse(input);
}
```

`Parser.parse`가 무엇을 반환하든 그 값은 `input`보다 오래 살아남습니다. `Parser`가 `input`의 참조를 가지고 있다면 언제든 app을 비정상 종료시킬 dangling pointer가 됩니다. `input`이 자신만큼 오래 살아 있어야 한다면 `Parser`가 `input`을 복사하고 그 복사본을 자신의 수명에 묶는 것이 이상적입니다(다음 장에서 더 다룹니다). 하지만 여기에는 이런 약속을 강제하는 장치가 없습니다. `Parser`의 문서에 `input`에 무엇을 기대하는지, `input`으로 무엇을 하는지 나와 있을지도 모릅니다. 문서가 없다면 code를 뒤져 알아내야 할 수도 있습니다.

---

Zig는 이런 runtime error를 compile error로 바꾸는 능력이 점점 좋아지고 있습니다. 제가 원래 쓴 예제는 Zig 0.16에서 더는 compile되지 않아 지금의 예제로 바꿨습니다(원래 것만큼 좋지는 않습니다). 실제 bug를 해결하는 방법은 몇 가지가 있지만, 이 경우 가장 간단한 방법은 값을 쓸 buffer(`[]u8`)를 호출하는 쪽에서 제공하게 하는 것입니다. 그러면 format한 값보다 buffer가 오래 살아 있도록 하는 책임이 호출하는 쪽으로 넘어갑니다. 하지만 언제나 이렇게 할 수 있는 것은 아닙니다. data가 함수 scope라는 엄격한 경계를 넘어 살아 있어야 할 때가 많습니다. 이럴 때 쓰는 것이 세 번째 memory 영역이자 다음 장의 주제인 heap입니다.

heap으로 넘어가기 전에, 이 글이 끝나기 전에 dangling pointer의 마지막 예제를 하나 더 볼 것이라고 미리 말해 둡니다. 그때쯤이면 언어를 충분히 다룬 뒤라서 조금 덜 복잡한 예제를 보여 줄 수 있습니다. 이 주제를 다시 다루려는 이유는 garbage collection이 있는 언어를 쓰던 개발자가 여기서 bug를 만나고 좌절하기 쉽기 때문입니다. 하지만 **반드시** 감을 잡게 될 것입니다. 결국 data가 언제 어디에 존재하는지 의식하는 일이 핵심입니다.
