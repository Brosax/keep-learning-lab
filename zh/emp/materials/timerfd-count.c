/* Keep Learning Lab · T3. Linux timerfd demonstration.
 * cc -std=c11 -O2 -Wall -Wextra timerfd-count.c -o timerfd-count
 * ./timerfd-count
 *
 * Each period is 50 ms. The caller deliberately waits 160 ms before
 * the first read. A busy host can report more than three expirations.
 */
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <inttypes.h>
#include <stdio.h>
#include <sys/timerfd.h>
#include <time.h>
#include <unistd.h>

static int sample(int fd)
{
    uint64_t ticks;
    ssize_t n;
    do {
        n = read(fd, &ticks, sizeof ticks);
    } while (n < 0 && errno == EINTR);

    if (n == (ssize_t)sizeof ticks) {
        printf("%zd bytes, %" PRIu64 " expiration(s)\n", n, ticks);
        return 0;
    }
    if (n < 0 && errno == EAGAIN) {
        puts("EAGAIN: no unread expirations");
        return 0;
    }
    if (n < 0) perror("read");
    else fprintf(stderr, "Unexpected read size: %zd\n", n);
    return 1;
}

int main(void)
{
    const struct itimerspec schedule = {
        .it_value = { .tv_nsec = 50000000 },
        .it_interval = { .tv_nsec = 50000000 }
    };
    struct timespec delay = { .tv_nsec = 160000000 };
    int fd = timerfd_create(CLOCK_MONOTONIC, TFD_NONBLOCK | TFD_CLOEXEC);
    if (fd < 0) {
        perror("timerfd_create");
        return 1;
    }
    int result = 1;
    if (timerfd_settime(fd, 0, &schedule, NULL) < 0) {
        perror("timerfd_settime");
        goto out;
    }
    while (nanosleep(&delay, &delay) < 0) {
        if (errno == EINTR) continue;
        perror("nanosleep");
        goto out;
    }
    result = sample(fd) || sample(fd);
out:
    if (close(fd) < 0) {
        perror("close");
        return 1;
    }
    return result;
}
