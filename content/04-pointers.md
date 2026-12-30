---
title: Pointers
order: 4
source: https://www.openmymind.net/learning_zig/pointers/
---

Zig에는 garbage collector가 없습니다. memory를 관리하는 부담은 개발자인 여러분이 집니다. memory 관리는 application의 성능, 안정성, 보안에 직접 영향을 주므로 책임이 막중합니다.

먼저 pointer부터 이야기하겠습니다. 그 자체로도 중요한 주제이지만, program의 data를 memory 관점에서 바라보는 연습을 시작하려는 뜻도 있습니다. pointer, heap 할당, dangling pointer를 이미 잘 안다면 두 장을 건너뛰고 Zig에 더 특화된 내용인 [Heap Memory와 할당자](./06-heap-memory.md)로 넘어가도 좋습니다.

---

다음 code는 `power`가 100인 사용자를 만든 뒤, 사용자의 power를 1 올리는 `levelUp` 함수를 호출합니다. 무엇이 출력될까요?

```zig
const std = @import("std");

pub fn main() void {
	var user = User{
		.id = 1,
		.power = 100,
	};

	// 이 줄을 추가했습니다
	levelUp(user);
	std.debug.print("User {d} has power of {d}\n", .{user.id, user.power});
}

fn levelUp(user: User) void {
	user.power += 1;
}

pub const User = struct {
	id: u64,
	power: i32,
};
```

짓궂은 장난이었습니다. 이 code는 compile되지 않습니다. `local variable is never mutated`라는 error가 나는데, `main`의 `user` 변수를 두고 하는 말입니다. 한 번도 변경하지 않는 변수는 `const`로 선언해야 합니다. 그런데 `levelUp`에서 `user`를 **분명히** 변경하고 있는데 왜 이럴까요? Zig compiler가 착각했다고 치고 한번 속여 봅시다. `user`를 변경한다는 사실을 compiler가 볼 수밖에 없게 만들겠습니다.

```zig
const std = @import("std");

pub fn main() void {
	var user = User{
		.id = 1,
		.power = 100,
	};
	user.power += 0;

	// 나머지 code는 같습니다
```

이번에는 `levelUp`에서 `cannot assign to constant`라는 error가 납니다. 1부에서 함수 매개변수는 상수라고 했으니 `user.power += 1;`은 유효하지 않습니다. compile error를 없애려면 `levelUp` 함수를 다음과 같이 바꿀 수 있습니다.

```zig
fn levelUp(user: User) void {
	var u = user;
	u.power += 1;
}
```

이제 compile은 되지만 `User 1 has power of 100`이 출력됩니다. code의 의도는 분명히 `levelUp`으로 사용자의 power를 `101`로 올리는 것인데 말입니다. 무슨 일이 일어난 걸까요?

이해하려면 data를 memory와 연결해서 생각하고, 변수는 type을 특정 memory 위치에 연결하는 이름표라고 생각하는 것이 도움이 됩니다. 예를 들어 `main`에서는 `User`를 하나 만듭니다. memory에 있는 이 data를 간단히 그려 보면 다음과 같습니다.

```text
user -> ------------ (id)
        |    1     |
        ------------ (power)
        |   100    |
        ------------
```

여기서 중요한 점은 두 가지입니다. 첫째, `user` 변수는 구조체의 시작 지점을 가리킵니다. 둘째, field는 차례대로 놓입니다. `user`에는 type도 있다는 점을 기억하세요. 이 type은 `id`가 64bit 정수이고 `power`가 32bit 정수라고 알려 줍니다. data의 시작 위치와 type을 알고 있으니 compiler는 `user.power`를 "시작점에서 64bit 떨어진 곳에 있는 32bit 정수에 접근하라"로 바꿀 수 있습니다. 이것이 변수의 힘입니다. 변수는 memory를 참조하면서, 그 memory를 의미 있게 이해하고 조작하는 데 필요한 type 정보까지 담고 있습니다.

> 기본적으로 Zig는 구조체의 memory layout을 보장하지 않습니다. field를 alphabet순으로 저장할 수도, 크기가 작은 순으로 저장할 수도, 사이를 띄워 저장할 수도 있습니다. code를 올바르게 변환할 수만 있다면 무엇이든 마음대로 할 수 있고, 이 자유 덕분에 몇 가지 최적화가 가능합니다. `packed struct`로 선언해야만 memory layout을 확실히 보장받습니다. memory layout이 C ABI(Application Binary Interface)와 일치하도록 보장하는 `extern struct`도 만들 수 있습니다. 그래도 위에서 그린 `user`의 모습은 합리적이고 쓸모 있습니다.

이번에는 memory 주소까지 넣어 조금 다르게 그려 보겠습니다. data가 시작하는 memory 주소는 제가 아무렇게나 지어낸 것입니다. 이 주소는 `user` 변수가 참조하는 memory 주소이자 첫 번째 field인 `id`가 있는 곳입니다. 시작 주소가 정해지면 그 뒤의 주소는 모두 상대적으로 정해집니다. `id`는 64bit 정수이므로 memory 8byte를 차지합니다. 따라서 `power`는 `$start_address + 8`에 있어야 합니다.

```text
user ->   ------------  (id: 1043368d0)
          |    1     |
          ------------  (power: 1043368d8)
          |   100    |
          ------------
```

직접 확인할 수 있도록 주소 연산자 `&`를 소개하겠습니다. 이름에서 알 수 있듯이 주소 연산자는 변수의 주소를 반환합니다(함수의 주소도 반환할 수 있습니다. 대단하지 않나요?). 기존 `User` 정의는 그대로 두고 `main`을 다음과 같이 바꿔 보세요.

```zig
pub fn main() void {
	const user = User{
		.id = 1,
		.power = 100,
	};
	std.debug.print("{*}\n{*}\n{*}\n", .{&user, &user.id, &user.power});
}
```

이 code는 `user`, `user.id`, `user.power`의 주소를 출력합니다. platform 등에 따라 결과가 다를 수 있지만, `user`와 `user.id`의 주소는 같고 `user.power`는 8byte 떨어져 있을 것입니다. 제 결과는 다음과 같습니다.

```text
learning.User@1043368d0
u64@1043368d0
i32@1043368d8
```

주소 연산자는 값을 가리키는 pointer를 반환합니다. 값을 가리키는 pointer는 별개의 type입니다. type이 `T`인 값의 주소는 `*T`이며 "T를 가리키는 pointer"라고 읽습니다. 따라서 `user`의 주소를 구하면 `*User`, 즉 `User`를 가리키는 pointer를 얻습니다.

```zig
pub fn main() void {
	var user = User{
		.id = 1,
		.power = 100,
	};
	user.power += 0;

	const user_p = &user;
	std.debug.print("{any}\n", .{@TypeOf(user_p)});
}
```

원래 목표는 `levelUp` 함수로 사용자의 `power`를 1 올리는 것이었습니다. compile은 됐지만 `power`를 출력해 보니 원래 값 그대로였습니다. 조금 건너뛰는 감이 있지만, `main`과 `levelUp` 양쪽에서 `user`의 주소를 출력하도록 code를 바꿔 봅시다.

```zig
pub fn main() void {
	var user = User{
		.id = 1,
		.power = 100,
	};
	user.power += 0;

	// 이 줄을 추가했습니다
	std.debug.print("main: {*}\n", .{&user});

	levelUp(user);
	std.debug.print("User {d} has power of {d}\n", .{user.id, user.power});
}

fn levelUp(user: User) void {
	// 이 줄을 추가합니다
	std.debug.print("levelUp: {*}\n", .{&user});
	var u = user;
	u.power += 1;
}
```

이 code를 실행하면 서로 다른 주소 두 개가 나옵니다. `levelUp`에서 수정하는 `user`와 `main`의 `user`가 다르다는 뜻입니다. Zig가 값의 복사본을 전달하기 때문입니다. 이상한 기본 동작처럼 보일 수 있지만, 함수가 매개변수를 수정하지 않는다고(수정할 수 없으니까요) 호출하는 쪽에서 확신할 수 있다는 장점이 있습니다. 이런 보장은 많은 경우에 반갑습니다. 물론 `levelUp`처럼 함수가 매개변수를 수정하기를 **원할** 때도 있습니다. 그러려면 `levelUp`이 복사본이 아니라 `main`에 있는 진짜 `user`를 다뤄야 합니다. 사용자의 주소를 함수에 넘기면 됩니다.

```zig
const std = @import("std");

pub fn main() void {
	var user = User{
		.id = 1,
		.power = 100,
	};

	// 더는 필요 없습니다
	// user.power += 1;

	// user -> &user
	levelUp(&user);
	std.debug.print("User {d} has power of {d}\n", .{user.id, user.power});
}

// User -> *User
fn levelUp(user: *User) void {
	user.power += 1;
}

pub const User = struct {
	id: u64,
	power: i32,
};
```

두 군데를 바꿨습니다. 첫째, `levelUp`을 호출할 때 `user` 대신 user의 주소인 `&user`를 넘깁니다. 그러면 함수는 더 이상 `User`를 받지 않고 `*User`를 받습니다. 이것이 두 번째로 바꾼 부분입니다.

`user.power += 0;`으로 user를 억지로 변경하던 지저분한 꼼수도 이제 필요 없습니다. 처음에 compile되지 않은 이유는 `user`가 `var`였기 때문입니다. compiler는 이 변수가 한 번도 변경되지 않는다고 알려 주었습니다. 우리는 compiler가 틀렸을지도 모른다고 생각해 억지로 값을 변경해서 "속였습니다". 하지만 이제 알다시피 `levelUp`에서 변경한 `user`는 다른 `user`였습니다. compiler가 옳았던 것입니다.

이제 code가 의도대로 동작합니다. 함수 매개변수와 memory model에는 아직 미묘한 점이 많지만 그래도 조금씩 나아가고 있습니다. 이쯤에서 구체적인 문법을 빼면 지금까지의 내용은 Zig에만 해당하는 것이 아니라고 말해 두는 게 좋겠습니다. 여기서 살펴보는 model은 가장 흔한 model입니다. 언어에 따라 많은 세부 사항을, 그리고 그만큼의 유연성을 개발자에게서 감추고 있을 뿐입니다.

## Methods

아마 여러분이라면 `levelUp`을 `User` 구조체의 method로 작성했을 것입니다.

```zig
pub const User = struct {
	id: u64,
	power: i32,

	fn levelUp(user: *User) void {
		user.power += 1;
	}
};
```

그러면 pointer를 받는 method는 어떻게 호출해야 할까요? `&user.levelUp()`처럼 써야 할까요? 사실 그냥 평소처럼 `user.levelUp()`이라고 호출하면 됩니다. Zig는 method가 pointer를 기대한다는 것을 알고 값을 알맞게(참조로) 전달합니다.

제가 처음에 함수를 고른 것은 모든 것이 겉으로 드러나 배우기 더 쉽기 때문입니다.

## 상수인 함수 매개변수

앞에서 Zig가 기본적으로 값의 복사본을 전달한다고 했습니다. 이를 "값에 의한 전달(pass by value)"이라고 합니다. 곧 보겠지만 실제로는 조금 더 미묘합니다. (hint: 객체가 중첩된 복잡한 값이라면 어떨까요?)

단순한 type만 놓고 보더라도, 사실 Zig는 code의 의도를 지킨다고 보장할 수만 있으면 매개변수를 원하는 방식으로 전달할 수 있습니다. 매개변수가 `User`였던 원래의 `levelUp`에서 Zig는 user의 복사본을 전달할 수도 있고, 함수가 변경하지 않는다고 보장할 수만 있다면 `main.user`의 참조를 전달할 수도 있습니다. (결국 우리가 **원한** 것은 변경이었지만, type을 `User`로 정했으니 compiler에는 변경을 원하지 않는다고 말한 셈입니다.)

이런 자유 덕분에 Zig는 매개변수 type에 따라 가장 좋은 전략을 쓸 수 있습니다. `User`처럼 작은 type은 값으로 전달해도, 즉 복사해도 비용이 적습니다. 더 큰 type은 참조로 전달하는 편이 더 쌀 수 있습니다. code의 의도만 지킨다면 Zig는 어떤 방식이든 쓸 수 있습니다. 함수 매개변수가 상수이기 때문에 가능한 일이기도 합니다.

함수 매개변수가 상수인 이유 하나를 이제 알게 됐습니다.

> 아주 작은 구조체를 복사하는 것보다 참조로 전달하는 쪽이 어떻게 더 느릴 수 있는지 궁금할지도 모르겠습니다. 다음 절에서 더 분명해지겠지만, 요점은 `user`가 pointer일 때 `user.power`에 접근하면 아주 작은 overhead가 생긴다는 것입니다. compiler는 복사하는 비용과 pointer를 거쳐 field에 간접적으로 접근하는 비용을 저울질해야 합니다.

## Pointer의 pointer

앞에서 `main` 함수 안의 `user`가 memory에서 어떤 모습인지 보았습니다. `levelUp`을 바꾼 지금은 memory가 어떤 모습일까요?

```text
main:
user -> ------------  (id: 1043368d0)  <---
        |    1     |                      |
        ------------  (power: 1043368d8)  |
        |   100    |                      |
        ------------                      |
                                          |
        .............  빈 공간            |
        .............  또는 다른 data     |
                                          |
levelUp:                                  |
user -> -------------  (*User)            |
        | 1043368d0 |----------------------
        -------------
```

`levelUp` 안에서 `user`는 `User`를 가리키는 pointer이고, 그 값은 주소입니다. 물론 아무 주소가 아니라 `main.user`의 주소입니다. `levelUp`의 `user` 변수가 구체적인 값을 나타낸다는 점을 분명히 해 둘 필요가 있습니다. 그 값이 주소일 뿐입니다. 게다가 **그저** 주소이기만 한 것이 아니라 `*User`라는 type이기도 합니다. 모든 것이 아주 일관됩니다. pointer든 아니든 변수는 type 정보를 주소에 연결합니다. pointer에 특별한 점이 있다면 `user.power`처럼 점 문법을 쓸 때 Zig가 `user`가 pointer임을 알고 자동으로 주소를 따라간다는 것뿐입니다.

> pointer를 거쳐 field에 접근할 때 다른 기호를 써야 하는 언어도 있습니다.

중요한 것은 `levelUp`의 `user` 변수 자체도 memory의 어떤 주소에 존재한다는 점입니다. 앞에서처럼 직접 확인할 수 있습니다.

```zig
fn levelUp(user: *User) void {
	std.debug.print("{*}\n{*}\n", .{&user, user});
	user.power += 1;
}
```

이 code는 `user` 변수가 참조하는 주소와 변수의 값을 출력합니다. 이 값은 `main`에 있는 `user`의 주소입니다.

`user`가 `*User`라면 `&user`는 무엇일까요? `**User`, 즉 "`User`를 가리키는 pointer를 가리키는 pointer"입니다. 둘 중 하나의 memory가 바닥날 때까지 계속할 수도 있습니다!

간접 참조를 여러 단계 거쳐야 하는 경우도 **있지만** 지금은 필요 없습니다. 이 절에서 보여 주려는 것은 pointer가 특별하지 않다는 점입니다. pointer는 그저 주소인 값과 type일 뿐입니다.

## 중첩된 pointer

지금까지 `User`는 정수 두 개만 담은 단순한 구조체였습니다. memory를 그려 보기도 쉽고, "복사"한다고 할 때 헷갈릴 일도 없습니다. 하지만 `User`가 더 복잡해져서 pointer를 담으면 어떻게 될까요?

```zig
pub const User = struct {
	id: u64,
	power: i32,
	name: []const u8,
};
```

slice인 `name`을 추가했습니다. slice는 길이와 pointer라고 했습니다. `user`의 이름을 `"Goku"`로 초기화하면 memory에서 어떤 모습일까요?

```text
user -> -------------  (id: 1043368d0)
        |     1     |
        -------------  (power: 1043368d8)
        |    100    |
        -------------  (name.len: 1043368dc)
        |     4     |
        -------------  (name.ptr: 1043368e4)
  ------| 1182145c0 |
  |     -------------
  |
  |     .............  빈 공간
  |     .............  또는 다른 data
  |
  --->  -------------  (1182145c0)
        |    'G'    |
        -------------
        |    'o'    |
        -------------
        |    'k'    |
        -------------
        |    'u'    |
        -------------
```

새로 추가한 `name` field는 `len`과 `ptr` field로 이루어진 slice입니다. 두 field는 다른 field와 함께 차례대로 놓입니다. 64bit platform에서는 `len`과 `ptr` 모두 64bit, 즉 8byte입니다. 흥미로운 것은 `name.ptr`의 값입니다. memory의 다른 위치를 가리키는 주소입니다.

> 문자열 literal을 썼으므로 `user.name.ptr`은 binary 안에서 모든 상수를 저장하는 영역의 특정 위치를 가리킵니다.

여러 단계로 중첩하면 type은 이보다 훨씬 복잡해질 수 있습니다. 하지만 단순하든 복잡하든 동작 방식은 같습니다. `levelUp`이 평범한 `User`를 받고 Zig가 복사본을 전달하던 원래 code로 돌아가 봅시다. 이제 pointer가 중첩됐는데 memory는 어떤 모습일까요?

답은 값의 얕은 복사(shallow copy)만 이루어진다는 것입니다. 변수로 바로 접근할 수 있는 memory만 복사한다고 표현하기도 합니다. `levelUp`이 `name`이 잘못됐을지도 모르는 어설픈 `user` 복사본을 받는 것처럼 보일 수도 있습니다. 하지만 `user.name.ptr` 같은 pointer도 값이고, 그 값은 주소라는 점을 기억하세요. 주소를 복사해도 여전히 같은 주소입니다.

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

그림에서 보듯 얕은 복사로도 문제없습니다. pointer의 값은 주소이므로 값을 복사하면 같은 주소를 얻습니다. 이 점은 가변성에 중요한 영향을 미칩니다. 함수는 복사본을 받았으므로 `main.user`에서 바로 접근할 수 있는 field는 변경할 수 없습니다. 하지만 같은 `name`에는 접근할 수 있으니 이것은 변경할 수 있을까요? 이 경우에는 안 됩니다. `name`이 `const`이기 때문입니다. 게다가 "Goku"라는 값은 문자열 literal이라서 언제나 불변입니다. 하지만 code를 조금 손보면 얕은 복사가 어떤 영향을 주는지 확인할 수 있습니다.

```zig
const std = @import("std");

pub fn main() void {
	var name = [4]u8{'G', 'o', 'k', 'u'};
	const user = User{
		.id = 1,
		.power = 100,
		// slice로 자릅니다, [4]u8 -> []u8
		.name = name[0..],
	};
	levelUp(user);
	std.debug.print("{s}\n", .{user.name});
}

fn levelUp(user: User) void {
	user.name[2] = '!';
}

pub const User = struct {
	id: u64,
	power: i32,
	// []const u8 -> []u8
	name: []u8
};
```

위 code는 "Go!u"를 출력합니다. 이렇게 하려면 `name`의 type을 `[]const u8`에서 `[]u8`로 바꾸고, 언제나 불변인 문자열 literal 대신 배열을 만들어 잘라야 했습니다. 일관성이 없다고 느낄 수도 있습니다. 값으로 전달하면 함수가 직접 접근하는 field는 변경할 수 없지만, pointer 너머에 있는 값은 변경할 수 있으니까요. `name`이 불변이기를 **원했다면** `[]u8` 대신 `[]const u8`로 선언했어야 합니다.

구현이 다른 언어도 있지만, 많은 언어가 이와 똑같거나 아주 비슷하게 동작합니다. 난해해 보일 수 있지만 일상적인 programming의 기본입니다. 다행히 간단한 예제와 code 조각만으로도 완전히 익힐 수 있습니다. system의 다른 부분이 복잡해져도 이 개념까지 더 복잡해지지는 않습니다.

## 재귀 구조체

구조체가 재귀적이어야 할 때도 있습니다. 기존 code의 `User`에 `?User` type의 optional field `manager`를 추가해 봅시다. 그러면서 `User`를 두 개 만들어 한 명을 다른 한 명의 manager로 지정하겠습니다.

```zig
const std = @import("std");

pub fn main() void {
	const leto = User{
		.id = 1,
		.power = 9001,
		.manager = null,
	};

	const duncan = User{
		.id = 1,
		.power = 9001,
		.manager = leto,
	};

	std.debug.print("{any}\n{any}", .{leto, duncan});
}

pub const User = struct {
	id: u64,
	power: i32,
	manager: ?User,
};
```

이 code는 compile되지 않고 `type 'learning.User' depends on itself for field declared here`라는 error가 납니다. 모든 type은 compile time에 크기를 알 수 있어야 하기 때문입니다.

이름은 길이가 제각각일 수 있는데도 `name`을 추가할 때는 이런 문제가 없었습니다. 문제는 값의 크기가 아니라 type 자체의 크기입니다. offset으로 field에 접근하는 등 앞에서 이야기한 모든 일을 하려면 Zig가 type의 크기를 알아야 합니다. `name`은 `[]const u8` slice이고, 크기는 `len` 8byte와 `ptr` 8byte를 합친 16byte로 정해져 있습니다.

optional이나 union이라면 모두 같은 문제가 생기리라 생각할 수도 있습니다. 하지만 둘 다 가능한 최대 크기가 알려져 있어서 Zig가 그 크기를 쓸 수 있습니다. 재귀 구조체에는 그런 상한이 없습니다. 한 번 재귀할 수도, 두 번 재귀할 수도, 수백만 번 재귀할 수도 있습니다. 그 횟수는 `User`마다 다르고 compile time에는 알 수 없습니다.

답은 `name`에서 이미 보았습니다. pointer를 쓰면 됩니다. pointer의 크기는 언제나 `usize`와 같습니다. 64bit platform에서는 8byte입니다. 실제 이름인 "Goku"를 `user`와 나란히 저장하지 않았듯이, pointer를 쓰면 manager가 더는 `user`의 memory layout에 묶이지 않습니다.

```zig
const std = @import("std");

pub fn main() void {
	const leto = User{
		.id = 1,
		.power = 9001,
		.manager = null,
	};

	const duncan = User{
		.id = 1,
		.power = 9001,
		// leto -> &leto로 변경
		.manager = &leto,
	};

	std.debug.print("{any}\n{any}", .{leto, duncan});
}

pub const User = struct {
	id: u64,
	power: i32,
	// ?User -> ?*const User로 변경
	manager: ?*const User,
};
```

재귀 구조체가 필요한 날은 영영 오지 않을 수도 있습니다. 하지만 여기서 다룬 것은 data modeling이 아닙니다. pointer와 memory model을 이해하고 compiler가 무슨 일을 하는지 더 잘 아는 것이 목적입니다.

---

pointer를 어려워하는 개발자가 많습니다. pointer에는 어딘가 잡힐 듯 잡히지 않는 구석이 있습니다. 정수나 문자열, `User`처럼 구체적으로 느껴지지 않습니다. 이 모든 것을 완벽히 이해해야만 다음으로 넘어갈 수 있는 것은 아닙니다. 하지만 완전히 익혀 둘 가치가 있고, Zig만을 위해서도 아닙니다. Ruby, Python, JavaScript 같은 언어에서는, 그리고 그보다 덜하지만 C#, Java, Go에서도 이런 세부 사항이 숨겨져 있습니다. 그래도 여전히 존재하면서 code를 작성하는 방식과 code가 실행되는 방식에 영향을 줍니다. 그러니 천천히 예제를 만져 보고, debug 출력문을 넣어 변수와 그 주소를 살펴보세요. 많이 살펴볼수록 더 분명해질 것입니다.
