/// <reference types="astro/client" />

interface CurrentMemberInfo {
  memberId: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  isWixEmployee: boolean;
}

declare namespace App {
  interface Locals {
    member?: CurrentMemberInfo;
  }
}
