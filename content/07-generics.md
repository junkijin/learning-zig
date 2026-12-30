---
title: Generics
order: 7
source: https://www.openmymind.net/learning_zig/generics/
---

앞 장에서 `IntList`라는 아주 기본적인 동적 배열을 만들었습니다. 이 자료 구조의 목적은 개수가 변하는 값을 저장하는 것이었습니다. 사용한 algorithm은 어떤 type의 data에도 쓸 수 있지만, 구현은 `i64` 값에 묶여 있었습니다. 여기서 generic이 등장합니다. generic의 목표는 algorithm과 자료 구조를 특정 type에서 분리해 추상화하는 것입니다.

많은 언어가 특별한 문법과 generic 전용 규칙으로 generic을 구현합니다. Zig의 generic은 독립된 기능이라기보다 이 언어가 무엇을 할 수 있는지 보여 주는 표현에 가깝습니다. 구체적으로 말하면 Zig의 강력한 compile time metaprogramming을 활용합니다.

먼저 감을 잡기 위해 조금 우스운 예제를 보겠습니다.

```zig
const std = @import("std");

pub fn main() !void {
	var arr: IntArray(3) = undefined;
	arr[0] = 1;
	arr[1] = 10;
	arr[2] = 100;
	std.debug.print("{any}\n", .{arr});
}

fn IntArray(comptime length: usize) type {
	return [length]i64;
}
```

위 code는 `{ 1, 10, 100 }`을 출력합니다. 흥미로운 점은 함수가 `type`을 반환한다는 것입니다(그래서 함수 이름이 PascalCase입니다). 게다가 아무 type이 아니라 함수 매개변수에 따라 정해지는 type입니다. 이 code가 동작하는 것은 `length`를 `comptime`으로 선언했기 때문입니다. 즉, `IntArray`를 호출할 때는 compile time에 알려진 `length`를 넘겨야 합니다. 함수가 `type`을 반환하고, `type`은 언제나 compile time에 알려져야 하므로 꼭 필요한 조건입니다.

함수는 원시 type과 배열뿐 아니라 **어떤** type이든 반환할 수 있습니다. 예를 들어 조금만 바꾸면 구조체를 반환하게 할 수 있습니다.

```zig
const std = @import("std");

pub fn main() !void {
	var arr: IntArray(3) = undefined;
	arr.items[0] = 1;
	arr.items[1] = 10;
	arr.items[2] = 100;
	std.debug.print("{any}\n", .{arr.items});
}

fn IntArray(comptime length: usize) type {
	return struct {
		items: [length]i64,
	};
}
```

이상해 보일 수 있지만 `arr`의 type은 정말로 `IntArray(3)`입니다. 다른 type과 똑같은 type이고, `arr`도 다른 값과 똑같은 값입니다. `IntArray(7)`을 호출하면 또 다른 type이 됩니다. 좀 더 깔끔하게 만들어 봅시다.

```zig
const std = @import("std");

pub fn main() !void {
	var arr = IntArray(3).init();
	arr.items[0] = 1;
	arr.items[1] = 10;
	arr.items[2] = 100;
	std.debug.print("{any}\n", .{arr.items});
}

fn IntArray(comptime length: usize) type {
	return struct {
		items: [length]i64,

		fn init() IntArray(length) {
			return .{
				.items = undefined,
			};
		}
	};
}
```

언뜻 보면 더 깔끔해 보이지 않을 수도 있습니다. 하지만 이름이 없고 함수 안에 중첩됐다는 점만 빼면 지금까지 본 다른 구조체와 다를 바 없는 모습이 되어 가고 있습니다. field도 있고 함수도 있습니다. "오리처럼 생겼다면..."이라는 말도 있지 않습니까. 이것은 평범한 구조체처럼 생겼고, 헤엄치고, 꽥꽥거립니다. 실제로 평범한 구조체이기 때문입니다.

type을 반환하는 함수와 그에 따르는 문법에 익숙해지려고 이런 길을 택했습니다. 더 일반적인 generic을 만들려면 마지막으로 하나만 더 바꾸면 됩니다. 함수가 `type`을 받아야 합니다. 사실 작은 변화지만, `type`은 `usize`보다 추상적으로 느껴질 수 있어서 천천히 진행했습니다. 이제 한 걸음 크게 내디뎌서 앞에서 만든 `IntList`가 모든 type을 다룰 수 있게 바꿔 봅시다. 뼈대부터 시작하겠습니다.

```zig
fn List(comptime T: type) type {
	return struct {
		pos: usize,
		items: []T,
		allocator: Allocator,

		fn init(allocator: Allocator) !List(T) {
			return .{
				.pos = 0,
				.allocator = allocator,
				.items = try allocator.alloc(T, 4),
			};
		}
	};
}
```

위 `struct`는 `i64`가 `T`로 바뀐 것 말고는 `IntList`와 거의 똑같습니다. `T`가 특별해 보일 수 있지만 변수 이름일 뿐입니다. `item_type`이라고 불러도 됩니다. 다만 Zig의 명명 규칙에 따르면 `type` type의 변수는 PascalCase로 씁니다.

> 좋든 나쁘든 type 매개변수를 글자 하나로 나타내는 관습은 Zig보다 훨씬 오래됐습니다. 대부분의 언어에서 기본으로 `T`를 흔히 쓰지만, hash map의 key와 값 type 매개변수에 `K`와 `V`를 쓰는 것처럼 맥락에 따라 다른 글자를 쓰기도 합니다.

이 뼈대가 잘 이해되지 않는다면 `T`를 쓰는 두 곳, `items: []T`와 `allocator.alloc(T, 4)`를 생각해 보세요. 이 generic type을 쓸 때는 다음과 같이 instance를 만듭니다.

```zig
var list = try List(u32).init(allocator);
```

code를 compile할 때 compiler는 모든 `T`를 찾아 `u32`로 바꾼 새로운 type을 만듭니다. `List(u32)`를 다시 쓰면 compiler는 앞에서 만든 type을 재사용합니다. `List(bool)`이나 `List(User)`처럼 `T`에 새로운 값을 지정하면 새로운 type이 만들어집니다.

generic `List`를 완성하려면 말 그대로 나머지 `IntList` code를 복사해 붙여 넣고 `i64`를 `T`로 바꾸면 됩니다. 전체 code는 다음과 같습니다.

```zig
const std = @import("std");
const Allocator = std.mem.Allocator;

pub fn main() !void {
	var gpa: std.heap.SafeAllocator = .init(std.heap.page_allocator, .{});
	const allocator = gpa.allocator();

	var list = try List(u32).init(allocator);
	defer list.deinit();

	for (0..10) |i| {
		try list.add(@intCast(i));
	}

	std.debug.print("{any}\n", .{list.items[0..list.pos]});
}

fn List(comptime T: type) type {
	return struct {
		pos: usize,
		items: []T,
		allocator: Allocator,

		fn init(allocator: Allocator) !List(T) {
			return .{
				.pos = 0,
				.allocator = allocator,
				.items = try allocator.alloc(T, 4),
			};
		}

		fn deinit(self: List(T)) void {
			self.allocator.free(self.items);
		}

		fn add(self: *List(T), value: T) !void {
			const pos = self.pos;
			const len = self.items.len;

			if (pos == len) {
				// 공간이 다 찼습니다
				// 두 배 큰 slice를 새로 만듭니다
				var larger = try self.allocator.alloc(T, len * 2);

				// 앞서 추가한 원소를 새 공간으로 복사합니다
				@memcpy(larger[0..len], self.items);

				self.allocator.free(self.items);

				self.items = larger;
			}

			self.items[pos] = value;
			self.pos = pos + 1;
		}
	};
}
```

`init` 함수는 `List(T)`를 반환하고, `deinit`과 `add` 함수는 각각 `List(T)`와 `*List(T)`를 받습니다. 이런 간단한 code에서는 괜찮지만, 자료 구조가 커지면 generic 이름을 매번 다 쓰기가 번거로울 수 있습니다. type 매개변수가 여러 개면 더욱 그렇습니다(예를 들어 key와 값의 `type`을 따로 받는 hash map). 내장 함수 `@This()`는 호출한 위치를 감싸는 가장 안쪽의 `type`을 반환합니다. 그래서 `List(T)`는 보통 다음과 같이 작성합니다.

```zig
fn List(comptime T: type) type {
	return struct {
		pos: usize,
		items: []T,
		allocator: Allocator,

		// 추가한 줄
		const Self = @This();

		fn init(allocator: Allocator) !Self {
			// ... 같은 code
		}

		fn deinit(self: Self) void {
			// .. 같은 code
		}

		fn add(self: *Self, value: T) !void {
			// .. 같은 code
		}
	};
}
```

`Self`는 특별한 이름이 아니라 변수일 뿐이고, 값이 `type`이라서 PascalCase로 씁니다. 앞에서 `List(T)`를 쓴 자리에 `Self`를 쓰면 됩니다.

---

type 매개변수가 여러 개이고 algorithm이 더 정교한 복잡한 예제를 만들 수도 있습니다. 하지만 결국 generic code의 핵심은 위의 간단한 예제와 다르지 않을 것입니다. 다음 장에서 표준 library의 `ArrayList(T)`와 `StringHashMap(V)`를 살펴볼 때 generic을 다시 만나겠습니다.
