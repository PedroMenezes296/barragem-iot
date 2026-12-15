#pragma once
struct DateTime {
  int yearValue, monthValue, dayValue, hourValue, minuteValue, secondValue;
  DateTime(int year = 2026, int month = 11, int day = 23, int hour = 12, int minute = 0, int second = 0)
    : yearValue(year), monthValue(month), dayValue(day), hourValue(hour), minuteValue(minute), secondValue(second) {}
  DateTime(const char*, const char*) : DateTime() {}
  bool isValid() const {
    if (yearValue < 2000 || yearValue > 2099 || monthValue < 1 || monthValue > 12 || dayValue < 1 || hourValue < 0 || hourValue > 23 || minuteValue < 0 || minuteValue > 59 || secondValue < 0 || secondValue > 59) return false;
    const int days[] = {31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
    return dayValue <= days[monthValue - 1] + (monthValue == 2 && yearValue % 4 == 0 ? 1 : 0);
  }
  int year() const { return yearValue; }
  int month() const { return monthValue; }
  int day() const { return dayValue; }
  int hour() const { return hourValue; }
  int minute() const { return minuteValue; }
  int second() const { return secondValue; }
};
struct RTC_DS3231 {
  DateTime current;
  bool begin() { return true; }
  bool lostPower() { return false; }
  void adjust(DateTime) {}
  DateTime now() { return current; }
};
