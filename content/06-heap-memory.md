---
title: Heap Memory와 할당자
order: 6
source: https://www.openmymind.net/learning_zig/heap_memory/
---

지금까지 본 것은 모두 크기를 미리 알아야 한다는 제약이 있었습니다. 배열의 길이는 언제나 compile time에 알려집니다(사실 길이가 type의 일부입니다). 우리가 쓴 문자열도 모두 compile time에 길이가 알려진 문자열 literal이었습니다.

게다가 지금까지 본 두 가지 memory 관리 전략인 전역 data와 call stack은 단순하고 효율적이지만 한계가 있습니다. 둘 다 크기가 동적으로 변하는 data를 다룰 수 없고, data의 수명이 엄격하게 정해져 있습니다.

이 장은 두 가지 주제로 나뉩니다. 첫 번째는 세 번째 memory 영역인 heap의 전반적인 개요입니다. 두 번째는 heap memory를 관리하는 Zig의 단순하면서도 독특한 방식입니다. C의 `malloc`을 써 보는 등 heap memory에 익숙하더라도, Zig에 특화된 내용이 많으니 첫 번째 주제도 읽어 보는 것이 좋습니다.

## Heap

heap은 우리가 쓸 수 있는 세 번째이자 마지막 memory 영역입니다. 전역 data나 call stack에 비하면 heap은 무엇이든 가능한 무법천지 서부와 비슷합니다. heap에서는 runtime에 정해지는 크기의 memory를 runtime에 만들 수 있고, 그 수명도 마음대로 다룰 수 있습니다.

call stack은 stack frame을 쌓고 빼는 단순하고 예측 가능한 방식으로 data를 관리하기 때문에 훌륭합니다. 이 장점은 단점이기도 합니다. data의 수명이 call stack에서의 위치에 묶이기 때문입니다. heap은 정반대입니다. 정해진 수명 주기가 없어서 data가 필요한 만큼 오래 또는 짧게 살 수 있습니다. 그리고 이 장점이 곧 단점입니다. 정해진 수명 주기가 없으니 우리가 data를 해제하지 않으면 아무도 해제해 주지 않습니다.

예제를 봅시다.

```zig
const std = @import("std");

pub fn main() !void {
	// 할당자는 곧 다룹니다
	var gpa: std.heap.SafeAllocator = .init(std.heap.page_allocator, .{});
	const allocator = gpa.allocator();

	// ** 다음 두 줄이 중요합니다 **
	var arr = try allocator.alloc(usize, try getRandomCount());
	defer allocator.free(arr);

	for (0..arr.len) |i| {
		arr[i] = i;
	}
	std.debug.print("{any}\n", .{arr});
}

fn getRandomCount() !u8 {
	// TODO: 0 대신 제대로 된 seed를 쓰기
	var prng = std.Random.DefaultPrng.init(0);
	const random = prng.random();
	return random.uintAtMost(u8, 5) + 5;
}
```

Zig의 할당자는 곧 다루겠습니다. 지금은 `allocator`가 `std.mem.Allocator`라는 것만 알아 두세요. 여기서는 이 할당자의 method 가운데 `alloc`과 `free`를 씁니다. `allocator.alloc`을 `try`로 호출하는 것을 보면 실패할 수 있다는 사실을 알 수 있습니다. 현재 발생할 수 있는 error는 `OutOfMemory`뿐입니다. 매개변수를 보면 동작 방식을 대체로 짐작할 수 있습니다. type(`T`)과 개수를 받고, 성공하면 `[]T` slice를 반환합니다. 할당은 runtime에 이루어집니다. 개수를 runtime에야 알 수 있으니 그럴 수밖에 없습니다.

일반적으로 모든 `alloc`에는 짝이 되는 `free`가 있어야 합니다. `alloc`은 memory를 할당하고 `free`는 해제합니다. 이 간단한 code만 보고 상상력을 제한하지는 마세요. `try alloc`과 `defer free`를 함께 쓰는 pattern이 **흔한** 데는 그럴 만한 이유가 있습니다. 할당한 곳 가까이에서 해제하면 실수할 여지가 비교적 적습니다. 하지만 한곳에서 할당하고 다른 곳에서 해제하는 일도 그만큼 흔합니다. 앞에서 말했듯이 heap에는 정해진 수명 주기가 없습니다. HTTP handler에서 memory를 할당하고, code에서 전혀 관계없는 부분인 background thread에서 해제할 수도 있습니다.

## defer와 errdefer

잠시 곁길로 빠지자면, 위 code에 `defer`라는 새로운 기능이 나왔습니다. `defer`는 scope를 벗어날 때 지정한 code나 block을 실행합니다. scope의 끝에 도달하는 경우뿐 아니라 scope에서 반환하는 경우도 "scope를 벗어나는" 것입니다. `defer`가 할당자나 memory 관리에만 쓰이는 것은 아니며 어떤 code든 실행할 수 있습니다. 하지만 위와 같은 용도로 흔히 씁니다.

Zig의 defer는 Go의 defer와 비슷하지만 큰 차이가 하나 있습니다. Zig에서는 defer를 감싼 scope가 끝날 때 실행되고, Go에서는 defer를 감싼 함수가 끝날 때 실행됩니다. Go 개발자가 아니라면 아마 Zig의 방식이 덜 놀라울 것입니다.

`defer`의 친척뻘인 `errdefer`도 scope를 벗어날 때 지정한 code나 block을 실행하지만, error를 반환할 때만 실행합니다. 설정 과정이 복잡해서 error가 나면 이전에 할당한 것을 되돌려야 할 때 유용합니다.

다음 예제는 갑자기 복잡해집니다. `errdefer`와 함께, `init`에서 할당하고 `deinit`에서 해제하는 흔한 pattern을 보여 줍니다.

```zig
const std = @import("std");
const Allocator = std.mem.Allocator;

pub const Game = struct {
	players: []Player,
	history: []Move,
	allocator: Allocator,

	fn init(allocator: Allocator, player_count: usize) !Game {
		const players = try allocator.alloc(Player, player_count);
		errdefer allocator.free(players);

		// player마다 최근 이동 10개를 저장합니다
		const history = try allocator.alloc(Move, player_count * 10);

		// 꼭 필요한 것은 아닙니다. 위의 alloc 다음에는 실패할 수 있는 code가
		// 없으므로 이 errdefer는 절대 실행되지 않습니다. 하지만 나중에
		// 함수가 바뀌어 실패할 수 있는 code가 추가되면, 이것을 넣는 일을
		// 잊어버리기 쉽습니다.
		errdefer allocator.free(history);

		return .{
			.players = players,
			.history = history,
			.allocator = allocator,
		};
	}

	fn deinit(game: Game) void {
		const allocator = game.allocator;
		allocator.free(game.players);
		allocator.free(game.history);
	}
};
```

이 예제에서 두 가지를 볼 수 있습니다. 첫째는 `errdefer`의 유용함입니다. 정상적인 상황에서는 `players`를 `init`에서 할당하고 `deinit`에서 해제합니다. 하지만 `history`를 초기화하다가 실패하는 예외적인 경우가 있습니다. 이때만큼은 `players`에 할당한 memory를 되돌려야 합니다.

둘째는 동적으로 할당한 두 slice `players`와 `history`의 수명 주기가 application logic에 따라 정해진다는 점입니다. `deinit`을 언제 호출해야 하는지, 누가 호출해야 하는지 정해 둔 규칙은 없습니다. 수명을 마음대로 정할 수 있어 좋지만, `deinit`을 아예 호출하지 않거나 두 번 이상 호출해서 일을 그르칠 수도 있으니 나쁘기도 합니다.

> `init`과 `deinit`이라는 이름이 특별한 것은 아닙니다. Zig 표준 library가 쓰는 이름을 community가 받아들였을 뿐입니다. 표준 library에서도 경우에 따라 `open`과 `close`처럼 더 어울리는 이름을 씁니다.

## 이중 해제와 memory 누수

방금 언제 해제해야 하는지 정해 둔 규칙은 없다고 했습니다. 하지만 꼭 그렇지는 않습니다. 중요한 규칙이 몇 가지 있는데, 여러분이 꼼꼼히 챙기는 것 말고는 강제할 방법이 없을 뿐입니다.

첫 번째 규칙은 같은 memory를 두 번 해제할 수 없다는 것입니다.

```zig
const std = @import("std");

pub fn main() !void {
	var gpa: std.heap.SafeAllocator = .init(std.heap.page_allocator, .{});
	const allocator = gpa.allocator();

	const arr = try allocator.alloc(usize, 4);
	allocator.free(arr);
	allocator.free(arr);

	std.debug.print("This won't get printed\n", .{});
}
```

이 code의 마지막 줄은 예언과도 같습니다. 정말로 **출력되지 않습니다**. 같은 memory를 두 번 `free`하기 때문입니다. 이를 이중 해제(double-free)라고 하며 허용되지 않습니다. 여기서는 `double free of ...`라는 panic과 함께 memory를 어디서 할당하고 해제했는지 나옵니다. 쉽게 피할 수 있을 것 같지만, 수명이 복잡하게 얽힌 큰 project에서는 원인을 추적하기 어려울 수 있습니다.

두 번째 규칙은 참조가 없는 memory는 해제할 수 없다는 것입니다. 당연한 말 같지만, 누가 해제할 책임이 있는지 늘 분명하지는 않습니다. 다음 code는 소문자로 바꾼 새 문자열을 만듭니다.

```zig
const std = @import("std");
const Allocator = std.mem.Allocator;

fn allocLower(allocator: Allocator, str: []const u8) ![]const u8 {
	var dest = try allocator.alloc(u8, str.len);

	for (str, 0..) |c, i| {
		dest[i] = switch (c) {
			'A'...'Z' => c + 32,
			else => c,
		};
	}

	return dest;
}
```

위 code는 괜찮습니다. 하지만 다음과 같이 쓰면 문제가 있습니다.

```zig
// 사실 이 code에서는 std.ascii.eqlIgnoreCase를 써야 합니다
fn isSpecial(allocator: Allocator, name: [] const u8) !bool {
	const lower = try allocLower(allocator, name);
	return std.mem.eql(u8, lower, "admin");
}
```

이것은 memory 누수입니다. `allocLower`에서 만든 memory가 해제되지 않습니다. 그뿐 아니라 `isSpecial`이 반환되고 나면 영영 해제할 수 없습니다. garbage collector가 있는 언어에서는 더 이상 접근할 수 없게 된 data를 언젠가 garbage collector가 해제해 줍니다. 하지만 위 code에서는 `isSpecial`이 반환되면 할당한 memory의 유일한 참조인 `lower` 변수를 잃어버립니다. process가 종료될 때까지 그 memory는 없는 셈입니다. 이 함수가 새게 하는 memory는 몇 byte뿐이겠지만, 오래 실행되는 process에서 이 함수를 반복해서 호출하면 조금씩 **쌓여서** 결국 memory가 바닥납니다.

이중 해제는 적어도 program이 곧바로 비정상 종료됩니다. memory 누수는 은밀하게 퍼질 수 있습니다. 근본 원인을 찾기 어려울 뿐만이 아닙니다. 누수가 아주 작거나 드물게 실행되는 code에 있으면 알아채기는 더욱 어렵습니다. 워낙 흔한 문제라서 Zig는 도움이 되는 기능을 제공합니다. 할당자를 이야기할 때 살펴보겠습니다.

## create와 destroy

`std.mem.Allocator`의 `alloc` method는 두 번째 매개변수로 받은 길이의 slice를 반환합니다. 값이 하나만 필요하다면 `alloc`과 `free` 대신 `create`와 `destroy`를 씁니다. 몇 장 앞에서 pointer를 배울 때 `User`를 만들어 power를 올려 보려고 했습니다. 다음은 그 code를 `create`로 heap에 만들어 제대로 동작하게 한 version입니다.

```zig
const std = @import("std");

pub fn main() !void {
	// 다시 말하지만 할당자는 곧 다룹니다!
	var gpa: std.heap.SafeAllocator = .init(std.heap.page_allocator, .{});
	const allocator = gpa.allocator();

	// heap에 User를 만듭니다
	var user = try allocator.create(User);

	// 이 scope가 끝날 때 user에 할당한 memory를 해제합니다
	defer allocator.destroy(user);

	user.id = 1;
	user.power = 100;

	// 이 줄을 추가했습니다
	levelUp(user);
	std.debug.print("User {d} has power of {d}\n", .{user.id, user.power});
}

fn levelUp(user: *User) void {
	user.power += 1;
}

pub const User = struct {
	id: u64,
	power: i32,
};
```

`create` method는 type(`T`) 하나만 매개변수로 받습니다. 그 type을 가리키는 pointer나 error를 반환하므로 반환 type은 `!*T`입니다. `user`를 만들고 나서 `id`나 `power`를 설정하지 않으면 어떻게 되는지 궁금할 수 있습니다. 그것은 field를 `undefined`로 설정한 것과 같으며, 그때의 동작은 말 그대로 정의되어 있지 않습니다.

5장에서 dangling pointer를 이야기했습니다. 지금은 삭제한 원래 예제는 다음과 같았습니다.

```zig
pub const User = struct {
	fn init(id: u64, power: i32) *User{
		var user = User{
			.id = id,
			.power = power,
		};
		// dangling pointer입니다
		return &user;
	}
};
```

Zig 0.16부터는 compiler가 이 실수를 잡아내기 때문에 예제를 바꿨습니다. 이 경우에는 `User`를 가리키는 pointer(`*User`)보다 `User`를 반환하는 편이 아마 더 나았을 것입니다. 하지만 함수가 직접 만든 것의 pointer를 반환하기를 **원할** 때도 있습니다. call stack의 엄격한 제약에서 벗어난 수명이 필요할 때입니다. `create`를 썼다면 위의 dangling pointer 문제를 해결할 수 있었습니다.

```zig
// 이제 init이 실패할 수 있으므로 반환 type이 바뀌었습니다
// *User -> !*User
fn init(allocator: std.mem.Allocator, id: u64, power: i32) !*User{
	const user = try allocator.create(User);
	user.* = .{
		.id = id,
		.power = power,
	};
	return user;
}
```

`user.* = .{...}`이라는 새로운 문법이 나왔습니다. 조금 이상하고 저도 좋아하지는 않지만, 앞으로 보게 될 문법입니다. 오른쪽은 이미 본 것으로, type을 추론하는 구조체 초기화 구문입니다. `user.* = User{...}`처럼 type을 명시할 수도 있습니다. 왼쪽의 `user.*`는 pointer를 역참조하는 방법입니다. `&`는 `T`를 받아 `*T`를 만들고, `.*`는 반대로 `*T` type의 값에 적용해 `T`를 얻습니다. `create`가 `!*User`를 반환하므로 `user`의 type은 `*User`라는 점을 기억하세요.

## 할당자

Zig의 핵심 원칙 중 하나는 "숨은 memory 할당은 없다"입니다. 어떤 언어를 써 왔느냐에 따라 별로 특별하게 들리지 않을 수도 있습니다. 하지만 표준 library의 `malloc` 함수로 memory를 할당하는 C와는 뚜렷이 다릅니다. C에서는 함수가 memory를 할당하는지 알고 싶으면 source를 읽으며 `malloc` 호출을 찾아야 합니다.

Zig에는 기본 할당자가 없습니다. 위의 모든 예제에서 memory를 할당하는 함수는 `std.mem.Allocator` 매개변수를 받았습니다. 관례에 따라 보통 첫 번째 매개변수로 받습니다. Zig의 표준 library 전체와 third-party library 대부분은 memory를 할당하려면 호출하는 쪽에서 할당자를 넘겨 달라고 요구합니다.

이렇게 명시하는 방식은 두 가지가 있습니다. 간단한 경우에는 함수를 호출할 때마다 할당자를 넘깁니다. 앞에서 본 `allocLower`가 이 방식입니다. `alloc`처럼 할당자의 method를 직접 호출할 때도 할당한다는 사실이 그대로 드러납니다. 이런 method 가운데 여러분이 조만간 쓰게 될 만한 것은 `print`입니다. 지금까지 쓴 `std.debug.print`와 비슷하지만, 문자열을 stderr에 쓰는 대신 memory를 할당해 문자열을 반환합니다.

```zig
const say = try allocator.print("It's over {d}!!!", .{user.power});
defer allocator.free(say);
```

> `print`는 Zig 0.17에서 할당자의 method가 됐습니다. 그전에는 `std.fmt.allocPrint(allocator, ...)`라고 썼으며, 이 함수는 이제 폐기 예정(deprecated)입니다.

다른 방식은 `init`에 할당자를 넘기고 객체가 내부에서 쓰는 것입니다. 앞에서 본 `Game` 구조체가 이 방식입니다. 객체에 할당자를 주기는 했지만 어느 method를 호출할 때 실제로 할당하는지는 알 수 없으므로 덜 명시적입니다. 이 방식은 오래 살아 있는 객체에 더 실용적입니다.

할당자를 주입하면 명시적일 뿐 아니라 유연하다는 장점도 있습니다. `std.mem.Allocator`는 `alloc`, `free`, `create`, `destroy`를 비롯한 몇 가지 함수를 제공하는 interface입니다. 지금까지는 `std.heap.SafeAllocator`만 보았지만, 표준 library나 third-party library에서 다른 구현도 찾을 수 있습니다.

> Zig에는 interface를 만드는 편리한 문법 설탕이 없습니다. interface처럼 동작하게 하는 pattern 중 하나가 tagged union이지만, 진짜 interface에 비하면 제약이 있습니다. 다른 pattern도 생겨나 표준 library 곳곳에서 쓰이고 있으며, `std.mem.Allocator`가 그 예입니다. 관심이 있다면 제가 [interface를 설명한 blog 글](https://www.openmymind.net/Zig-Interfaces/)을 읽어 보세요.

library를 만든다면 `std.mem.Allocator`를 받아서 어떤 할당자 구현을 쓸지 사용자가 정하게 하는 것이 가장 좋습니다. 그렇지 않다면 여러분이 알맞은 할당자를 골라야 합니다. 곧 보겠지만 꼭 하나만 골라야 하는 것은 아닙니다. program 안에서 여러 할당자를 만들 만한 이유가 있을 수 있습니다.

## SafeAllocator

`std.heap.SafeAllocator`는 memory 누수, 이중 해제 같은 실수를 찾아 주는 thread 안전한 할당자로, 개발할 때 쓰기 좋습니다. 많은 program에서는 이 할당자 하나면 충분합니다. program을 시작할 때 할당자를 만들어 필요한 함수에 넘깁니다. 제가 만든 [HTTP server library](https://github.com/karlseguin/http.zig)의 예제 code가 좋은 예입니다.

```zig
const std = @import("std");
const httpz = @import("httpz");

// `init` 매개변수는 8장에서 이야기합니다
pub fn main(init: std.process.Init) !void {
	// 범용 할당자를 만듭니다
	var gpa: std.heap.SafeAllocator = .init(std.heap.page_allocator, .{});

	// 여기서 std.mem.Allocator를 얻습니다
	const allocator = gpa.allocator();

	// 할당자가 필요한 함수와 library에 넘깁니다
	var server = try httpz.Server(void).init(init.io, allocator, .{.address = .localhost(5882)}, {});
	defer {
		server.stop();
		server.deinit();
	}

	var router = try server.router(.{});
	router.get("/api/user/:id", getUser, .{});

	// 현재 thread를 blocking합니다
	try server.listen();
}
```

`SafeAllocator`를 만들고, 여기서 `std.mem.Allocator`를 얻어 HTTP server의 `init` 함수에 넘깁니다. 더 복잡한 project라면 `allocator`를 code의 여러 부분에 넘기고, 각 부분은 다시 자신의 함수, 객체, 의존성에 넘길 것입니다.

> Zig 0.16까지는 이 자리에 `DebugAllocator`를 썼고, 그보다 전에는 이름이 `GeneralPurposeAllocator`였습니다. 아직도 이 이름들이 쓰이는 것을 볼 수 있고, 변수 이름이 `gpa`인 것도 그 때문입니다. `DebugAllocator`는 0.17에도 남아 있지만 폐기 예정(deprecated)입니다.

`gpa`를 만드는 문법이 조금 이상해 보일 수 있습니다. `.init` 앞에는 왜 아무것도 없을까요? 이것은 선언 literal(declaration literal)입니다. 변수의 type을 `std.heap.SafeAllocator`로 명시했으므로 Zig는 그 type 안에서 `init`이라는 선언을 찾습니다. 다음과 같이 더 명시적으로 쓰면 해독하기 쉬울 것입니다.

```zig
var gpa: std.heap.SafeAllocator = .init(std.heap.page_allocator, .{});

// 다음과 같습니다

var gpa = std.heap.SafeAllocator.init(std.heap.page_allocator, .{});
```

선언 literal의 이름이 언제나 `init`인 것은 아닙니다. type에 따라 이름이 다르거나 여러 개일 수 있습니다. 예를 들어 8장에서 볼 `ArrayList`는 `.empty` 선언 literal로 초기화합니다.

`init`의 첫 번째 인수는 `SafeAllocator`가 실제로 memory를 얻어 올 할당자입니다. 여기서 쓴 `std.heap.page_allocator`는 OS에 memory를 직접 요청합니다. 할당자가 다른 할당자를 감싸는 것은 흔한 일이며, 잠시 뒤에 또 보게 됩니다.

두 번째 인수인 `.{}`의 의미가 헷갈릴 수 있습니다. 이것은 앞에서 본 것으로, type을 암묵적으로 정하는 구조체 초기화 구문입니다. type은 무엇이고 field는 어디에 있을까요? type은 `std.heap.SafeAllocator.Options`입니다. `Options` 구조체에 기본값이 정의되어 있어서 field를 설정하지 않고 그 기본값을 씁니다. 설정이나 option에 흔히 쓰는 pattern입니다. 사실 몇 줄 아래에서 HTTP server의 `init`에 `.{.address = .localhost(5882)}`를 넘길 때도 같은 pattern이 나옵니다. 이때는 `address` 하나만 빼고 모두 기본값을 씁니다.

## std.testing.allocator

memory 누수 이야기에 적잖이 걱정이 됐다가, Zig가 도울 수 있다는 말에 더 알고 싶어졌기를 바랍니다. 그 도움은 `std.mem.Allocator`인 `std.testing.allocator`에서 나옵니다. 현재는 `SafeAllocator`로 구현하고 Zig의 test runner와 통합되어 있지만 이는 구현 세부 사항입니다. 중요한 것은 test에서 `std.testing.allocator`를 쓰면 memory 누수를 대부분 잡아낼 수 있다는 점입니다.

흔히 ArrayList라고 부르는 동적 배열은 이미 잘 알고 있을 것입니다. 동적 programming 언어에서는 모든 배열이 동적 배열인 경우가 많습니다. 동적 배열은 원소 개수가 변할 수 있습니다. Zig에는 제대로 된 generic ArrayList가 있지만, 여기서는 누수 탐지를 보여 주기 위해 정수만 담는 동적 배열을 만들어 보겠습니다.

```zig
pub const IntList = struct {
	pos: usize,
	items: []i64,
	allocator: Allocator,

	fn init(allocator: Allocator) !IntList {
		return .{
			.pos = 0,
			.allocator = allocator,
			.items = try allocator.alloc(i64, 4),
		};
	}

	fn deinit(self: IntList) void {
		self.allocator.free(self.items);
	}

	fn add(self: *IntList, value: i64) !void {
		const pos = self.pos;
		const len = self.items.len;

		if (pos == len) {
			// 공간이 다 찼습니다
			// 두 배 큰 slice를 새로 만듭니다
			var larger = try self.allocator.alloc(i64, len * 2);

			// 앞서 추가한 원소를 새 공간으로 복사합니다
			@memcpy(larger[0..len], self.items);

			self.items = larger;
		}

		self.items[pos] = value;
		self.pos = pos + 1;
	}
};
```

흥미로운 부분은 `add`에서 `pos == len`일 때입니다. 현재 배열이 가득 차서 더 큰 배열을 만들어야 한다는 뜻입니다. `IntList`는 다음과 같이 쓸 수 있습니다.

```zig
const std = @import("std");
const Allocator = std.mem.Allocator;

pub fn main() !void {
	var gpa: std.heap.SafeAllocator = .init(std.heap.page_allocator, .{});
	const allocator = gpa.allocator();

	var list = try IntList.init(allocator);
	defer list.deinit();

	for (0..10) |i| {
		try list.add(@intCast(i));
	}

	std.debug.print("{any}\n", .{list.items[0..list.pos]});
}
```

code는 잘 실행되고 올바른 결과를 출력합니다. 그런데 `list`의 `deinit`을 **분명히** 호출했는데도 memory 누수가 있습니다. 알아채지 못했어도 괜찮습니다. 이제 test를 작성하면서 `std.testing.allocator`를 써 볼 것이니까요.

```zig
const testing = std.testing;
test "IntList: add" {
	// 여기서 testing.allocator를 씁니다!
	var list = try IntList.init(testing.allocator);
	defer list.deinit();

	for (0..5) |i| {
		try list.add(@intCast(i+10));
	}

	try testing.expectEqual(5, list.pos);
	try testing.expectEqual(10, list.items[0]);
	try testing.expectEqual(11, list.items[1]);
	try testing.expectEqual(12, list.items[2]);
	try testing.expectEqual(13, list.items[3]);
	try testing.expectEqual(14, list.items[4]);
}
```

따라 하고 있다면 test를 `IntList`, `main`과 같은 file에 넣으세요. Zig의 test는 보통 test하는 code와 같은 file에, 대개 그 code 가까이에 작성합니다. `zig test learning.zig`로 test를 실행하면 근사하게 실패합니다.

```text
1/1 learning.test.IntList: add...OK
[SafeAllocator] (err): leaked [addr: 100980010, len: 32 (0x20) align: 8] allocated at:
/code/zig/learning.zig:27:32: 0x10084e7e7 in init (test)
			.items = try allocator.alloc(i64, 4),
                               ^
/code/zig/learning.zig:58:29: 0x10084ed0b in test.IntList: add (test)
	var list = try IntList.init(testing.allocator);
                            ^

... stack 정보 생략 ...

All 1 tests passed.
1 errors were logged.
1 tests leaked memory.
```

검증은 모두 통과했지만 memory 누수가 있어서 실패했습니다. 다행히 test용 할당자가 새는 memory를 어디서 할당했는지 정확히 알려 줍니다. 이제 어디서 새는지 보이나요? 보이지 않는다면 일반적으로 모든 `alloc`에 짝이 되는 `free`가 있어야 한다는 점을 떠올려 보세요. 우리 code는 `deinit`에서 `free`를 한 번 호출합니다. 하지만 `alloc`은 `init`에서 한 번 호출하고, `add`를 호출할 때 공간이 더 필요하면 그때마다 또 호출합니다. `alloc`으로 공간을 더 할당할 때마다 이전의 `self.items`를 `free`해야 합니다.

```zig
// 기존 code
var larger = try self.allocator.alloc(i64, len * 2);
@memcpy(larger[0..len], self.items);

// 추가한 code
// 이전에 할당한 memory를 해제합니다
self.allocator.free(self.items);
```

원소를 `larger` slice로 복사한 다음 이 마지막 줄을 추가하면 문제가 해결됩니다. `zig test learning.zig`를 실행하면 이제 error가 없을 것입니다.

## ArenaAllocator

`SafeAllocator`는 어떤 경우에나 잘 동작하므로 기본으로 쓰기에 알맞습니다. 하지만 program을 작성하다 보면 더 특화된 할당자가 유리한 할당 pattern을 만날 수 있습니다. 처리가 끝나면 버려도 되는, 수명이 짧은 상태가 필요한 경우가 한 예입니다. parser에 이런 요구 사항이 흔합니다. `parse` 함수의 뼈대는 다음과 같을 것입니다.

```zig
fn parse(allocator: Allocator, input: []const u8) !Something {
	const buf = try allocator.alloc(u8, 512);
	defer allocator.free(buf);

	const nesting = try allocator.alloc(NestType, 10);
	defer allocator.free(nesting);

	const state = State{
		.buf = buf,
		.nesting = nesting,
	};

	return parseInternal(allocator, state, input);
}
```

이 정도는 관리하기 어렵지 않지만, `parseInternal`에서도 수명이 짧은 memory를 더 할당하고 해제해야 할 수 있습니다. 대신 ArenaAllocator를 만들면 할당한 memory를 한 번에 모두 해제할 수 있습니다.

```zig
fn parse(allocator: Allocator, input: []const u8) !Something {
	// 전달받은 할당자로 ArenaAllocator를 만듭니다
	var arena = std.heap.ArenaAllocator.init(allocator);

	// 이 arena에서 만든 것을 모두 해제합니다
	defer arena.deinit();

	// arena에서 std.mem.Allocator를 만듭니다.
	// 내부에서는 이 할당자를 씁니다
	const aa = arena.allocator();

	const state = State{
		// 여기서 aa를 씁니다!
		.buf = try aa.alloc(u8, 512),

		// 여기서 aa를 씁니다!
		.nesting = try aa.alloc(NestType, 10),
	};

	// 여기서 aa를 넘기므로 다른 할당도 모두
	// 우리 arena 안에서 이루어진다고 보장할 수 있습니다
	return parseInternal(aa, state, input);
}
```

`ArenaAllocator`는 자식 할당자를 받아 새로운 `std.mem.Allocator`를 만듭니다. 여기서는 `init`에 넘긴 할당자가 자식 할당자입니다. 새 할당자로 memory를 할당하거나 만들면 `free`나 `destroy`를 호출할 필요가 없습니다. `arena`의 `deinit`을 호출할 때 모두 해제됩니다. `free`나 `destroy`를 호출하더라도 가장 마지막에 할당한 memory만 되돌릴 뿐, 나머지 경우에는 아무 일도 하지 않습니다.

`ArenaAllocator`는 조심해서 써야 합니다. 할당한 memory를 원하는 대로 하나씩 해제할 방법이 없으므로, memory가 지나치게 늘어나기 전에 arena의 `deinit`이 호출된다고 확신할 수 있어야 합니다. 흥미롭게도 이를 아는 쪽은 내부일 수도 있고 외부일 수도 있습니다. 예를 들어 위의 뼈대 code에서는 상태의 수명이 내부 사정이므로 parser 안에서 ArenaAllocator를 활용하는 것이 타당합니다.

> ArenaAllocator처럼 이전에 할당한 memory를 한꺼번에 해제하는 장치가 있는 할당자에서는 모든 `alloc`에 짝이 되는 `free`가 있어야 한다는 규칙을 어길 수 있습니다. 하지만 `std.mem.Allocator`를 받았다면 내부 구현이 무엇인지 함부로 가정해서는 안 됩니다.

`IntList`는 사정이 다릅니다. 값을 10개 저장할 수도, 1천만 개 저장할 수도 있습니다. 수명도 몇 millisecond일 수도, 몇 주일 수도 있습니다. 어떤 할당자를 쓸지 `IntList`가 결정할 처지가 아닙니다. 이를 아는 것은 `IntList`를 쓰는 code입니다. 원래는 `IntList`를 다음과 같이 관리했습니다.

```zig
var gpa: std.heap.SafeAllocator = .init(std.heap.page_allocator, .{});
const allocator = gpa.allocator();

var list = try IntList.init(allocator);
defer list.deinit();
```

대신 ArenaAllocator를 넘길 수도 있습니다.

```zig
var gpa: std.heap.SafeAllocator = .init(std.heap.page_allocator, .{});
const allocator = gpa.allocator();

var arena = std.heap.ArenaAllocator.init(allocator);
defer arena.deinit();
const aa = arena.allocator();

var list = try IntList.init(aa);

// list.deinit을 호출해야 할지는 솔직히 저도 고민입니다.
// 위에서 defer arena.deinit()을 호출하므로 엄밀히는 필요 없습니다.
defer list.deinit();

...
```

`IntList`는 `std.mem.Allocator`만 다루므로 바꿀 필요가 없습니다. 설령 `IntList`가 내부에서 자체 arena를 **만든다고 해도** 잘 동작합니다. arena 안에 arena를 만들지 못할 이유는 없습니다.

마지막으로 짧은 예를 하나 더 들면, 앞에서 언급한 HTTP server는 `Response`에 arena 할당자를 공개합니다. 응답을 보내고 나면 arena를 비웁니다. arena의 수명을 예측할 수 있어서(요청의 시작부터 끝까지) 효율적인 선택입니다. 성능 면에서도, 쓰기 편하다는 면에서도 그렇습니다.

## FixedBufferAllocator

마지막으로 살펴볼 할당자는 `std.heap.FixedBufferAllocator`입니다. 우리가 제공한 buffer(`[]u8`)에서 memory를 할당합니다. 이 할당자에는 두 가지 큰 장점이 있습니다. 첫째, 쓸 수 있는 memory를 모두 미리 만들어 두므로 빠릅니다. 둘째, 할당할 수 있는 memory의 양이 자연스럽게 제한됩니다. 이 엄격한 제한은 단점으로 볼 수도 있습니다. 또 다른 단점은 `free`와 `destroy`가 마지막으로 할당하거나 만든 항목에만 동작한다는 것입니다(stack을 떠올려 보세요). 마지막이 아닌 할당을 해제하려고 호출해도 안전하지만 아무 일도 일어나지 않습니다.

```zig
const std = @import("std");

pub fn main() !void {
	var buf: [150]u8 = undefined;
	var fa = std.heap.FixedBufferAllocator.init(&buf);

	// 이 할당자로 할당한 memory를 모두 해제합니다
	defer fa.reset();

	const allocator = fa.allocator();

	const json = try std.json.Stringify.valueAlloc(allocator, .{
		.this_is = "an anonymous struct",
		.above = true,
		.last_param = "are options",
	}, .{.whitespace = .indent_2});

	// 이 memory를 직접 해제할 수도 있지만, 할당자가 FixedBufferAllocator라는
	// 것을 알고 있으므로 위의 `defer fa.reset()`에 맡겨도 됩니다
	defer allocator.free(json);

	std.debug.print("{s}\n", .{json});
}
```

위 code는 다음을 출력합니다.

```text
{
  "this_is": "an anonymous struct",
  "above": true,
  "last_param": "are options"
}
```

하지만 `buf`를 `[120]u8`로 바꾸면 `OutOfMemory` error가 납니다.

FixedBufferAllocator를, 그보다는 덜하지만 ArenaAllocator도, `reset`해서 재사용하는 pattern이 흔합니다. 이렇게 하면 이전에 할당한 memory가 모두 해제되고 할당자를 다시 쓸 수 있습니다.

## Release build용 할당자

`SafeAllocator`가 개발할 때 쓰기 좋은 할당자라고 했으니, release build에서는 무엇을 쓰는지 궁금했을 수 있습니다. release build에서 `SafeAllocator`를 쓰지 못할 이유는 없습니다. 다만 일부 system이 할당자에 요구하는 최고 수준의 성능을 내지는 못합니다. 그래도 궁금해할 만하다고 생각하니, Zig application에서 흔히 볼 수 있는 pattern을 소개하겠습니다.

```zig
const std = @import("std");
const builtin = @import("builtin");

pub fn main() !void {
	var gpa: std.heap.SafeAllocator = .init(std.heap.page_allocator, .{});
	const allocator = if (builtin.optimize == .debug) gpa.allocator()
	                  else std.heap.c_allocator;

	defer if (builtin.optimize == .debug) {
		if (gpa.deinit() > 0) {
			std.process.exit(1);
		}
	};

	// ...
}
```

자세히 살펴보지는 않겠지만, 요점은 `debug` build에서는 `SafeAllocator`를 쓰고 그 밖의 build에서는 `std.heap.c_allocator`를 쓴다는 것입니다. `std.heap.c_allocator`는 malloc을 감싼 것이라서 libc를 link해야 합니다. libc를 link하지 않는다면 `std.heap.smp_allocator`를 쓸 수 있습니다. 또 하나 흥미로운 점은 `debug` mode에서 program을 종료할 때 `SafeAllocator`의 누수 탐지 기능을 활용한다는 것입니다. `deinit`은 찾아낸 memory 누수를 보고하고 그 개수를 반환합니다.

> Zig 0.17에서 최적화 mode의 이름이 `debug`, `safe`, `fast`, `small`로 바뀌었습니다. 예전 code에서는 `Debug`, `ReleaseSafe`, `ReleaseFast`, `ReleaseSmall`이라는 이름과 `builtin.optimize`의 예전 이름인 `builtin.mode`를 볼 수 있습니다.

---

Zig에는 기본 할당자가 없어서 할당이 투명하고 유연합니다. `std.mem.Allocator`는 강력한 interface입니다. `ArenaAllocator`에서 보았듯이 특화된 할당자로 더 일반적인 할당자를 감쌀 수 있습니다.

더 넓게는 heap 할당의 강력함과 그에 따르는 책임이 잘 드러났기를 바랍니다. 원하는 크기의 memory를 원하는 수명으로 할당하는 능력은 대부분의 program에 꼭 필요합니다.

하지만 동적 memory는 복잡하므로 다른 방법이 없는지 늘 살펴보는 것이 좋습니다. 예를 들어 앞에서는 할당자의 `print`를 썼지만 표준 library에는 `std.mem.print`도 있습니다. 후자는 할당자 대신 buffer를 받습니다.

```zig
const std = @import("std");

pub fn main() !void {
	const name = "Leto";

	var buf: [100]u8 = undefined;
	const greeting = try std.mem.print(&buf, "Hello {s}", .{name});

	std.debug.print("{s}\n", .{greeting});
}
```

이 API는 memory 관리 부담을 호출하는 쪽으로 옮깁니다. `name`이 더 길거나 `buf`가 더 작다면 `std.mem.print`가 `NoSpaceLeft` error를 반환할 수 있습니다. 하지만 이름의 최대 길이처럼 application에 정해진 한도가 있는 경우도 많습니다. 그럴 때는 `std.mem.print`가 더 안전하고 빠릅니다.

동적 할당을 대신할 또 다른 방법은 data를 `*std.Io.Writer`로 streaming하는 것입니다. `Allocator`처럼 `Writer`도 file을 비롯한 여러 type이 구현하는 interface입니다. 앞에서는 `Stringify.valueAlloc`으로 JSON을 직렬화해 동적으로 할당한 문자열에 담았습니다. 대신 `value`에 `Writer`를 넘길 수도 있습니다.

```zig
const std = @import("std");
pub fn main() !void {
    // Zig의 Writer(와 Reader) 구현은 0.15에서 크게 바뀌기 시작해
    // 0.16에서 더 많이 바뀌었습니다.
    // 새로운 방식에는 장점이 많지만, 단순함은 거기에 들지 않습니다.

    var gpa: std.heap.SafeAllocator = .init(std.heap.page_allocator, .{});
    const allocator = gpa.allocator();

    var buf = std.Io.Writer.Allocating.init(allocator);
    defer buf.deinit();

    try dump(&buf.writer);
    std.debug.print("{s}\n", .{buf.written()});
}

fn dump(writer: *std.Io.Writer) !void {
    try std.json.Stringify.value(.{
        .this_is = "an anonymous struct",
        .above = true,
        .last_param = "are options",
    }, .{.whitespace = .indent_2}, writer);
}
```

> 할당자는 흔히 함수의 첫 번째 매개변수로 받지만, writer는 보통 마지막에 받습니다. `ಠ_ಠ`

이 예제에서도 여전히 `Allocator`를 쓰지만, 복사해서 붙여 넣고 바로 실행해 결과를 볼 수 있게 하려는 것일 뿐입니다. `dump`의 `writer` 매개변수는 file이나 다른 무언가에 쓰는 것일 수도 있습니다.

동적 할당을 모두 없애는 것이 목표는 아닙니다. 이런 대안은 특정한 경우에만 의미가 있으니 그럴 수도 없습니다. 하지만 이제 여러분에게는 선택지가 많습니다. stack frame부터 범용 할당자까지, 그 사이에 정적 buffer, streaming writer, 특화된 할당자도 있습니다.
