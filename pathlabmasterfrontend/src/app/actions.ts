"use server";

import { redirect } from "next/navigation";
import { requiredRegistrationFields } from "@/app/register/required-fields";

import {
  API_BASE_URL,
  API_ENDPOINTS,
  getDoctorListByLabId,
  getPendingReportsByPatientId,
  getTestListByLabId,
  getConfigByLabId,
  getOcrTestKeysFromConfig,
  getOcrColumnCountFromConfig,
  getOcrTestKeyMappingFromConfig,
  parseApiResponse,
  stringifyApiPayload,
} from "@/lib/api";

import {
  clearSessionUser,
  getDashboardPath,
  loginWithApi,
  requireUserType,
  setSessionUser,
} from "@/lib/auth";
import type {
  ConfigurationApiResponse,
  LabConfiguration,
  LabConfigurationValues,
} from "@/app/admin/settings/configuration/configuration-types";

export async function login(formData: FormData) {
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  const remember = formData.get("remember") === "on";

  const result = await loginWithApi(username, password);

  if (result.kind === "invalid") {
    redirect("/?error=invalid");
  }

  if (result.kind === "unsupported-role") {
    redirect("/?error=role");
  }

  if (result.kind === "unavailable") {
    redirect("/?error=server");
  }

  await setSessionUser(result.user, remember);
  redirect(getDashboardPath(result.user.userTypeName));
}

export async function logout() {
  await clearSessionUser();
  redirect("/");
}

export async function createUser(formData: FormData) {
  const currentUser = await requireUserType("SuperAdmin");
  const value = (name: string) => String(formData.get(name) ?? "").trim();

  const payload = {
    firstName: value("firstName"),
    lastName: value("lastName"),
    personalMobileNumber: Number(value("personalMobileNumber")),
    workMobileNumber: Number(value("workMobileNumber")),
    mailId: value("mailId"),
    address: value("address"),
    landmark: value("landmark"),
    city: value("city"),
    district: value("district"),
    state: value("state"),
    country: value("country"),
    pincode: Number(value("pincode")),
    labName: value("labName"),
    labId: Number(value("labId")),
    userTypeId: Number(value("userTypeId")),
    userName: value("userName"),
    password: value("password"),
    userTypeName: value("userTypeName"),
    updatedAt: new Date().toISOString(),
    updatedBy: currentUser.userId,
    createdAt: new Date().toISOString(),
    createdBy: currentUser.userId,
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.createUser, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, ["updatedBy", "createdBy"]),
      cache: "no-store",
    });
  } catch {
    redirect("/super-admin/users/create?error=connection");
  }

  if (!response.ok) {
    redirect(`/super-admin/users/create?error=${response.status}`);
  }

  redirect("/super-admin/users?created=1");
}

export async function createUserType(formData: FormData) {
  const currentUser = await requireUserType("SuperAdmin");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const now = new Date().toISOString();

  const payload = {
    userTypeName: value("userTypeName"),
    createdBy: currentUser.userId,
    updatedBy: currentUser.userId,
    createdAt: now,
    updatedAt: now,
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.createUserType, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, ["createdBy", "updatedBy"]),
      cache: "no-store",
    });
  } catch {
    redirect("/super-admin/roles/create?error=connection");
  }

  if (!response.ok) {
    redirect(`/super-admin/roles/create?error=${response.status}`);
  }

  redirect("/super-admin/roles?created=1");
}

function parseIdList(value: string) {
  const raw = value.trim();

  if (!raw) {
    return [];
  }

  const normalized = raw.startsWith("[") ? raw : raw.split(",").join(",");

  try {
    const parsed = JSON.parse(normalized);
    if (Array.isArray(parsed)) {
      return parsed
        .map((entry) => String(entry).trim())
        .filter(Boolean)
        .map((entry) => (/^-?\d+$/.test(entry) ? Number(entry) : entry));
    }
  } catch {
    // Fall through to comma-separated parsing below.
  }

  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => (/^-?\d+$/.test(entry) ? Number(entry) : entry));
}

export async function createTest(formData: FormData) {
  const currentUser = await requireUserType("SuperAdmin");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const now = new Date().toISOString();

  const serviceId = Number(value("serviceId"));
  const serviceGroupId = Number(value("serviceGroupId"));
  const labId = Number(value("labId"));
  const testCharges = Number(value("testCharges"));
  const parameterList = parseIdList(value("parameterList"));
  const parameterGroupList = parseIdList(value("parameterGroupList"));

  const testName = value("testName");
  const serviceName = value("serviceName");
  const labName = value("labName") || currentUser.labName;

  if (!testName || !serviceName || !Number.isFinite(serviceId) || serviceId <= 0) {
    redirect("/super-admin/tests/create?error=validation");
  }

  if (!Number.isFinite(serviceGroupId) || serviceGroupId <= 0) {
    redirect("/super-admin/tests/create?error=validation");
  }

  if (!Number.isFinite(labId) || labId <= 0) {
    redirect("/super-admin/tests/create?error=validation");
  }

  if (!Number.isFinite(testCharges)) {
    redirect("/super-admin/tests/create?error=validation");
  }

  const payload = {
    testName,
    parameterGroupList,
    parameterList,
    serviceId,
    serviceName,
    serviceShortName: value("serviceShortName") || serviceName,
    serviceGroupId,
    serviceGroupName: value("serviceGroupName") || "general",
    labName,
    labId,
    testCharges,
    createdBy: Number(currentUser.userId),
    updatedBy: Number(currentUser.userId),
    createdAt: now,
    updatedAt: now,
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.createTest, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, [
        "serviceId",
        "serviceGroupId",
        "labId",
        "testCharges",
        "createdBy",
        "updatedBy",
      ]),
      cache: "no-store",
    });
  } catch {
    redirect("/super-admin/tests/create?error=connection");
  }

  if (!response.ok) {
    redirect(`/super-admin/tests/create?error=${response.status}`);
  }

  redirect("/super-admin/tests?created=1");
}

export async function updateTest(formData: FormData) {
  const currentUser = await requireUserType("SuperAdmin");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const now = new Date().toISOString();

  const testId = String(value("testId"));
  const serviceId = Number(value("serviceId"));
  const serviceGroupId = Number(value("serviceGroupId"));
  const labId = Number(value("labId"));
  const testCharges = Number(value("testCharges"));
  const parameterList = parseIdList(value("parameterList"));
  const parameterGroupList = parseIdList(value("parameterGroupList"));

  const testName = value("testName");
  const serviceName = value("serviceName");
  const labName = value("labName") || currentUser.labName;

  if (!testId || !testName || !serviceName || !Number.isFinite(serviceId) || serviceId <= 0) {
    redirect(`/super-admin/tests/edit/${testId || ""}?error=validation`);
  }

  if (!Number.isFinite(serviceGroupId) || serviceGroupId <= 0) {
    redirect(`/super-admin/tests/edit/${testId}?error=validation`);
  }

  if (!Number.isFinite(labId) || labId <= 0) {
    redirect(`/super-admin/tests/edit/${testId}?error=validation`);
  }

  if (!Number.isFinite(testCharges)) {
    redirect(`/super-admin/tests/edit/${testId}?error=validation`);
  }

  const payload = {
    testId,
    testName,
    parameterGroupList,
    parameterList,
    serviceId,
    serviceName,
    serviceShortName: value("serviceShortName") || serviceName,
    serviceGroupId,
    serviceGroupName: value("serviceGroupName") || "general",
    labName,
    labId,
    testCharges,
    createdBy: String(value("createdBy") || currentUser.userId),
    updatedBy: String(currentUser.userId),
    createdAt: value("createdAt") || now,
    updatedAt: now,
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.updateTest, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, [
        "testId",
        "serviceId",
        "serviceGroupId",
        "labId",
        "testCharges",
        "createdBy",
        "updatedBy",
      ]),
      cache: "no-store",
    });
  } catch {
    redirect(`/super-admin/tests/edit/${payload.testId}?error=connection`);
  }

  if (!response.ok) {
    redirect(`/super-admin/tests/edit/${payload.testId}?error=${response.status}`);
  }

  redirect("/super-admin/tests?updated=1");
}

type TestChargeUpdate = {
  testId: number | string;
  testCharges: number;
};

type LabTestRecord = {
  testId: number | string;
  testName: string;
  parameterGroupList: string;
  parameterList: string;
  serviceId: number | string;
  serviceName: string;
  serviceShortName: string;
  serviceGroupId: number | string;
  labName: string;
  labId: number | string;
  serviceGroupName: string | null;
  testCharges: number;
  isImageUploadEnable: boolean;
  createdBy: number | string;
  updatedBy: number | string;
  createdAt: string;
  updatedAt: string;
};

export async function saveTestCharges(
  updates: TestChargeUpdate[],
): Promise<{ success: true } | { success: false; error: string }> {
  const currentUser = await requireUserType("Administrator");

  if (
    !Array.isArray(updates) ||
    updates.some(
      (test) =>
        !test ||
        !test.testId ||
        !Number.isFinite(test.testCharges) ||
        test.testCharges < 0,
    )
  ) {
    return { success: false, error: "The test charge updates are invalid." };
  }
  if (new Set(updates.map((test) => String(test.testId))).size !== updates.length) {
    return { success: false, error: "The test charge updates contain duplicate tests." };
  }

  if (updates.length === 0) {
    return { success: true };
  }

  try {
    const listResponse = await fetch(getTestListByLabId(currentUser.labId), {
      cache: "no-store",
    });
    if (!listResponse.ok) {
      return {
        success: false,
        error: `The test service returned status ${listResponse.status} while verifying updates.`,
      };
    }
    const listPayload = await parseApiResponse<
      LabTestRecord[] | { data?: LabTestRecord[] | null }
    >(listResponse);
    const availableTests = Array.isArray(listPayload)
      ? listPayload
      : listPayload.data ?? [];
    const testsById = new Map(
      availableTests.map((test) => [String(test.testId), test]),
    );
    const now = new Date().toISOString().replace("T", " ").slice(0, 19);
    const payload: LabTestRecord[] = [];

    for (const update of updates) {
      const test = testsById.get(String(update.testId));
      if (!test) {
        return {
          success: false,
          error: "One or more selected tests are not available for this laboratory. Reload and try again.",
        };
      }
      payload.push({
        ...test,
        testCharges: update.testCharges,
        labId: currentUser.labId,
        updatedBy: currentUser.userId,
        updatedAt: now,
      });
    }

    const response = await fetch(API_ENDPOINTS.saveTestCharges, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, [
        "testId",
        "serviceId",
        "serviceGroupId",
        "labId",
        "createdBy",
        "updatedBy",
      ]),
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        success: false,
        error: `The test service rejected the updates (status ${response.status}).`,
      };
    }
  } catch {
    return {
      success: false,
      error: "Unable to connect to the test service. Please try again.",
    };
  }

  return { success: true };
}

export async function updateLabConfiguration(
  configId: number | string,
  values: LabConfigurationValues,
): Promise<{ success: true } | { success: false; error: string }> {
  const currentUser = await requireUserType("Administrator");

  if (!configId || !values || typeof values !== "object") {
    return { success: false, error: "The configuration updates are invalid." };
  }

  const numericValues = [
    values.reportTopSpace,
    values.reportBottomSpace,
    values.qrCodeHorizantalPosition,
    values.qrCodeVerticalPosition,
    values.columnCount,
  ];
  if (
    numericValues.some(
      (value) => typeof value !== "number" || !Number.isFinite(value) || value < 0,
    ) ||
    (values.lineSpace !== null &&
      (typeof values.lineSpace !== "number" ||
        !Number.isFinite(values.lineSpace) ||
        values.lineSpace < 0)) ||
    !Number.isInteger(values.qrCodeHorizantalPosition) ||
    !Number.isInteger(values.qrCodeVerticalPosition) ||
    !Number.isInteger(values.columnCount) ||
    values.columnCount < 1 ||
    typeof values.qrCodeRequired !== "boolean" ||
    !values.testKeys ||
    typeof values.testKeys !== "object" ||
    Array.isArray(values.testKeys) ||
    !Object.values(values.testKeys).every(
      (keys) =>
        Array.isArray(keys) &&
        keys.every((key) => typeof key === "string"),
    ) ||
    !values.testKeyMapping ||
    typeof values.testKeyMapping !== "object" ||
    Array.isArray(values.testKeyMapping) ||
    !Object.values(values.testKeyMapping).every(
      (mapping) =>
        typeof mapping === "object" &&
        mapping !== null &&
        !Array.isArray(mapping) &&
        Object.values(mapping).every((key) => typeof key === "string"),
    )
  ) {
    return { success: false, error: "One or more configuration values are invalid." };
  }

  try {
    const configResponse = await fetch(getConfigByLabId(currentUser.labId), {
      cache: "no-store",
    });
    if (!configResponse.ok) {
      return {
        success: false,
        error: `The configuration service returned status ${configResponse.status} while verifying the update.`,
      };
    }

    const configPayload =
      await parseApiResponse<ConfigurationApiResponse>(configResponse);
    const existingConfig = (
      "data" in configPayload ? configPayload.data : configPayload
    ) as LabConfiguration | null;
    if (
      !existingConfig ||
      String(existingConfig.configId) !== String(configId) ||
      String(existingConfig.labId) !== String(currentUser.labId)
    ) {
      return {
        success: false,
        error: "This configuration is not available for your laboratory. Reload and try again.",
      };
    }

    const now = new Date().toISOString().replace("T", " ").slice(0, 19);
    const payload: LabConfiguration = {
      ...existingConfig,
      ...values,
      labId: currentUser.labId,
      updatedBy: currentUser.userId,
      updatedAt: now,
    };
    const response = await fetch(API_ENDPOINTS.updateConfig, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, [
        "configId",
        "labId",
        "createdBy",
        "updatedBy",
      ]),
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        success: false,
        error: `The configuration service rejected the update (status ${response.status}).`,
      };
    }
  } catch {
    return {
      success: false,
      error: "Unable to connect to the configuration service. Please try again.",
    };
  }

  return { success: true };
}

export async function deleteTest(formData: FormData) {
  await requireUserType("SuperAdmin");
  const testId = String(formData.get("testId") ?? "").trim();

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.deleteTest, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload({ testId }, ["testId"]),
      cache: "no-store",
    });
  } catch {
    redirect("/super-admin/tests?error=connection");
  }

  if (!response.ok) {
    redirect(`/super-admin/tests?error=${response.status}`);
  }

  redirect("/super-admin/tests?deleted=1");
}

export async function updateUserType(formData: FormData) {
  const currentUser = await requireUserType("SuperAdmin");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const now = new Date().toISOString();

  const payload = {
    userTypeId: String(value("userTypeId")),
    userTypeName: value("userTypeName"),
    createdBy: String(value("createdBy") || currentUser.userId),
    updatedBy: String(currentUser.userId),
    createdAt: value("createdAt") || now,
    updatedAt: now,
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.updateUserType, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, ["userTypeId", "createdBy", "updatedBy"]),
      cache: "no-store",
    });
  } catch {
    redirect(`/super-admin/roles/edit/${payload.userTypeId}?error=connection`);
  }

  if (!response.ok) {
    redirect(`/super-admin/roles/edit/${payload.userTypeId}?error=${response.status}`);
  }

  redirect("/super-admin/roles?updated=1");
}

export async function deleteUserType(formData: FormData) {
  await requireUserType("SuperAdmin");
  const userTypeId = String(formData.get("userTypeId") ?? "").trim();

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.deleteUserType, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload({ userTypeId }, ["userTypeId"]),
      cache: "no-store",
    });
  } catch {
    redirect("/super-admin/roles?error=connection");
  }

  if (!response.ok) {
    redirect(`/super-admin/roles?error=${response.status}`);
  }

  redirect("/super-admin/roles?deleted=1");
}

export async function registerLab(
  _previous: { error: string; values: Record<string, string> } | null,
  formData: FormData,
) {
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const values = {
    labName: value("labName"),
    firstName: value("firstName"),
    lastName: value("lastName"),
    personalMobileNumber: value("personalMobileNumber"),
    workMobileNumber: value("workMobileNumber"),
    mailId: value("mailId"),
    address: value("address"),
    landmark: value("landmark"),
    city: value("city"),
    distirct: value("distirct"),
    state: value("state"),
    country: value("country"),
    pincode: value("pincode"),
    userName: value("userName"),
  };
  const password = formData.get("password");
  for (const name of requiredRegistrationFields) {
    const field = formData.get(name);
    if (typeof field !== "string" || !field.trim()) {
      return { error: "Please complete all required fields.", values };
    }
  }
  if (![values.personalMobileNumber, values.workMobileNumber].every((mobile) => /^[1-9]\d{9}$/.test(mobile))) {
    return { error: "Enter both mobile numbers using 10 digits without a country code.", values };
  }
  if (!/^[1-9]\d{5}$/.test(values.pincode)) {
    return { error: "Enter a six-digit PIN code.", values };
  }
  if (values.mailId && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.mailId)) {
    return { error: "Enter a valid email address or leave it blank.", values };
  }
  if (password !== formData.get("confirmPassword")) {
    return { error: "The passwords do not match. Please enter them again.", values };
  }

  // Use the Indian calendar date even when the server runs in UTC.
  const now = new Date(Date.now() + 330 * 60_000);
  const start = now.toISOString();
  const timestamp = start.slice(0, 19).replace("T", " ");
  const end = new Date(now);
  end.setUTCDate(end.getUTCDate() + 30);
  const payload = {
    ...values,
    labId: start.replace(/\D/g, ""),
    personalMobileNumber: Number(values.personalMobileNumber),
    workMobileNumber: Number(values.workMobileNumber),
    pincode: Number(values.pincode),
    password,
    userTypeId: 2,
    userTypeName: "Administrator",
    sbuscriptionStartDate: start.slice(0, 10),
    sbuscriptionEndDate: end.toISOString().slice(0, 10),
    patientCountAlloted: 100,
    createdBy: 100,
    updatedBy: 100,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  let response: Response;
  try {
    response = await fetch(API_ENDPOINTS.registerLab, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, ["labId"]),
      cache: "no-store",
    });
  } catch {
    return { error: "Unable to reach the registration service. Please try again.", values };
  }
  let registrationResult: { status?: string; message?: string } = {};
  try {
    registrationResult = await response.json();
  } catch {
    // Some error responses may not include a JSON body.
  }
  if (!response.ok || registrationResult.status?.toLowerCase() === "failure") {
    const backendMessage = registrationResult.message?.trim();
    const error = backendMessage === "User Name Already Used"
      ? "This username is already in use. Please choose another username."
      : response.status === 409
        ? "These details are already registered. Check your details or log in."
        : backendMessage || "Registration failed. Check your details and try again.";
    return { error, values };
  }
  redirect("/?registered=1");
}

export async function createLab(formData: FormData) {
  const currentUser = await requireUserType("SuperAdmin");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const now = new Date().toISOString();

  const payload = {
    labName: value("labName"),
    firstName: value("firstName"),
    lastName: value("lastName"),
    personalMobileNumber: Number(value("personalMobileNumber")),
    workMobileNumber: Number(value("workMobileNumber")),
    mailId: value("mailId"),
    address: value("address"),
    landmark: value("landmark"),
    city: value("city"),
    distirct: value("distirct"),
    state: value("state"),
    country: value("country"),
    pincode: Number(value("pincode")),
    sbuscriptionStartDate: value("sbuscriptionStartDate"),
    sbuscriptionEndDate: value("sbuscriptionEndDate"),
    patientCountAlloted: Number(value("patientCountAlloted")),
    createdBy: currentUser.userId,
    updatedBy: currentUser.userId,
    createdAt: now,
    updatedAt: now,
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.createLab, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, ["createdBy", "updatedBy"]),
      cache: "no-store",
    });
  } catch {
    redirect("/super-admin/labs/create?error=connection");
  }

  if (!response.ok) {
    redirect(`/super-admin/labs/create?error=${response.status}`);
  }

  redirect("/super-admin/labs?created=1");
}

export async function createPatient(formData: FormData) {
  const currentUser = await requireUserType("Administrator");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const now = new Date().toISOString();
  const dateOfBirth = value("dateOfBirth").replace(
    /^(\d{4})-(\d{2})-(\d{2})$/,
    "$3/$2/$1",
  );
  const doctorIdValue = value("doctorId");
  const doctorNameValue = value("doctorName");

  const mobileNumberValue = value("mobileNumber");

  const payload = {
    firstName: value("firstName"),
    middleName: value("middleName"),
    lastName: value("lastName"),
    mobileNumber: mobileNumberValue ? Number(mobileNumberValue) : undefined,
    prefix: value("prefix"),
    mailId: value("mailId"),
    gender: value("gender"),
    dateOfBirth,
    doctorId: doctorIdValue ? String(doctorIdValue) : undefined,
    doctorName: doctorNameValue || undefined,
    year: Number(value("year")),
    month: Number(value("month")),
    days: Number(value("days")),
    adharNumber: Number(value("adharNumber")),
    labName: value("labName"),
    labId: String(value("labId") || currentUser.labId),
    updatedAt: now,
    updatedBy: String(currentUser.userId),
    createdAt: now,
    createdBy: String(currentUser.userId),
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.createPatient, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, ["labId", "updatedBy", "createdBy"]),
      cache: "no-store",
    });
  } catch {
    redirect("/admin/patients/create?error=connection");
  }

  if (!response.ok) {
    redirect(`/admin/patients/create?error=${response.status}`);
  }

  const patientResponse = await parseApiResponse<{
    patientId?: number | string;
    data?: { patientId?: number | string };
  }>(response);
  const createdPatientId = patientResponse.patientId ?? patientResponse.data?.patientId;

  if (!createdPatientId) {
    redirect("/admin/patients/create?error=missing-patient-id");
  }

  const patientName = [payload.firstName, payload.middleName, payload.lastName]
    .filter(Boolean)
    .join(" ");
  const successParams = new URLSearchParams({
    patientId: String(createdPatientId),
    patientName,
    mobileNumber: String(payload.mobileNumber ?? ""),
  });

  redirect(`/admin/patients/create/success?${successParams.toString()}`);
}

export async function createDoctor(formData: FormData) {
  const currentUser = await requireUserType("Administrator");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const now = new Date().toISOString();
  const doctorIdValue = value("doctorId");
  const sharingValue = value("shairingPercentage");
  const educationValue = value("educationQulification");

  const payload = {
    doctorId: doctorIdValue ? String(doctorIdValue) : undefined,
    doctorName: value("doctorName"),
    doctorMailId: value("doctorMailId") || undefined,
    doctorMobileNumber: String(value("doctorMobileNumber") || ""),
    shairingPercentage: sharingValue ? String(sharingValue) : undefined,
    labName: value("labName") || currentUser.labName,
    labId: String(value("labId") || currentUser.labId),
    educationQulification: educationValue || undefined,
    createdBy: String(currentUser.userId),
    updatedBy: String(currentUser.userId),
    createdAt: now,
    updatedAt: now,
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.createDoctor, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, [
        "doctorId",
        "doctorMobileNumber",
        "shairingPercentage",
        "labId",
        "createdBy",
        "updatedBy",
      ]),
      cache: "no-store",
    });
  } catch {
    redirect("/admin/doctors/create?error=connection");
  }

  if (!response.ok) {
    redirect(`/admin/doctors/create?error=${response.status}`);
  }

  redirect("/admin/doctors?created=1");
}

type CreatedDoctorApiResult = {
  doctorId?: number | string;
  doctorName?: string;
  doctorMailId?: string;
  doctorMobileNumber?: number | string;
  labName?: string;
  labId?: number | string;
};

export async function createDoctorForPatientSelection({
  doctorName,
  doctorMailId,
  doctorMobileNumber,
  labName,
  labId,
  createdBy,
  updatedBy,
}: {
  doctorName: string;
  doctorMailId: string;
  doctorMobileNumber: string;
  labName: string;
  labId: number | string;
  createdBy: number | string;
  updatedBy: number | string;
}) {
  const payload = {
    doctorName,
    doctorMailId,
    doctorMobileNumber: String(doctorMobileNumber),
    labName,
    labId: String(labId),
    createdBy: String(createdBy),
    updatedBy: String(updatedBy),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  try {
    const response = await fetch(API_ENDPOINTS.createDoctor, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, [
        "doctorMobileNumber",
        "labId",
        "createdBy",
        "updatedBy",
      ]),
      cache: "no-store",
    });

    if (!response.ok) {
      return { ok: false as const, message: "Unable to create doctor. Please try again.", doctor: null };
    }

    const parsed = await parseApiResponse<{
      data?: CreatedDoctorApiResult | CreatedDoctorApiResult[];
      result?: CreatedDoctorApiResult | CreatedDoctorApiResult[];
      doctor?: CreatedDoctorApiResult | CreatedDoctorApiResult[];
      message?: string;
      statusCode?: number;
    }>(response);

    const candidate =
      (parsed?.data && (Array.isArray(parsed.data) ? parsed.data[0] : parsed.data)) ??
      (parsed?.result && (Array.isArray(parsed.result) ? parsed.result[0] : parsed.result)) ??
      (parsed?.doctor && (Array.isArray(parsed.doctor) ? parsed.doctor[0] : parsed.doctor)) ??
      null;

    return {
      ok: true as const,
      message: parsed?.message ?? "Doctor created successfully.",
      doctor: candidate,
    };
  } catch {
    return { ok: false as const, message: "Unable to create doctor. Please try again.", doctor: null };
  }
}

export async function updateDoctor(formData: FormData) {
  const currentUser = await requireUserType("Administrator");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const now = new Date().toISOString();
  const sharingValue = value("shairingPercentage");
  const educationValue = value("educationQulification");

  const payload = {
    doctorId: String(value("doctorId")),
    doctorName: value("doctorName"),
    doctorMailId: value("doctorMailId") || undefined,
    doctorMobileNumber: value("doctorMobileNumber") || undefined,
    shairingPercentage: sharingValue ? String(sharingValue) : undefined,
    labName: value("labName") || currentUser.labName,
    labId: String(value("labId") || currentUser.labId),
    educationQulification: educationValue || undefined,
    createdBy: String(value("createdBy") || currentUser.userId),
    updatedBy: String(currentUser.userId),
    createdAt: value("createdAt") || now,
    updatedAt: now,
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.updateDoctor, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, [
        "doctorId",
        "doctorMobileNumber",
        "shairingPercentage",
        "labId",
        "createdBy",
        "updatedBy",
      ]),
      cache: "no-store",
    });
  } catch {
    redirect(`/admin/doctors/edit/${payload.doctorId}?error=connection`);
  }

  if (!response.ok) {
    redirect(`/admin/doctors/edit/${payload.doctorId}?error=${response.status}`);
  }

  redirect("/admin/doctors?updated=1");
}

async function saveMdDoctor(formData: FormData, isUpdate: boolean) {
  const currentUser = await requireUserType("Administrator");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const mdDoctorId = value("mdDoctorId") || value("doctorId");
  const doctorName = value("doctorName");
  const mobileNumber = value("doctorMobileNumber");
  const email = value("doctorMailId");
  const signPositionValue = value("signPosition");
  const numericMobileNumber = Number(mobileNumber);
  const signPosition = Number(signPositionValue);
  const signature = formData.get("signature");
  const hasSignature = signature instanceof File && signature.size > 0;
  const removeSignature = value("removeSignature") === "true";
  const existingSignatureValue = value("existingSignImage");
  const route = isUpdate && mdDoctorId
    ? `/admin/settings/doctor-sign/edit/${encodeURIComponent(mdDoctorId)}`
    : "/admin/settings/doctor-sign/create";

  if (
    !doctorName ||
    !mobileNumber ||
    !email ||
    !signPositionValue ||
    !Number.isFinite(numericMobileNumber) ||
    !Number.isInteger(signPosition) ||
    signPosition < 1 ||
    (!isUpdate && !hasSignature) ||
    (removeSignature && (!isUpdate || hasSignature)) ||
    (isUpdate && !mdDoctorId)
  ) {
    redirect(`${route}?error=invalid`);
  }

  const doctor: Record<string, unknown> = {
    doctorName,
    doctorMailId: email,
    doctorMobileNumber: numericMobileNumber,
    shairingPercentage: 0,
    labName: currentUser.labName,
    labId: String(currentUser.labId),
    educationQulification: value("educationQulification"),
    active: value("isActive") === "true",
    signPosition,
    createdBy: isUpdate ? Number(value("createdBy") || currentUser.userId) : Number(currentUser.userId),
  };

  if (!isUpdate || hasSignature || removeSignature) {
    doctor.signUrl = removeSignature ? null : value("signUrl") || null;
  }
  if (isUpdate && mdDoctorId) doctor.mdDoctorId = mdDoctorId;
  if (removeSignature) doctor.signImage = null;

  const requestBody = new FormData();
  requestBody.append(
    "doctor",
    stringifyApiPayload(doctor, ["labId", "createdBy", "mdDoctorId"]),
  );
  if (hasSignature && signature instanceof File) {
    requestBody.append("signature", signature, signature.name);
  } else if (isUpdate && !removeSignature) {
    const existingSignature = getExistingMdDoctorSignature(existingSignatureValue);
    if (existingSignatureValue && !existingSignature) {
      redirect(`${route}?error=signature-preserve`);
    }
    if (existingSignature) {
      requestBody.append("signature", existingSignature.blob, existingSignature.fileName);
    }
  }

  let response: Response;
  try {
    response = await fetch(
      isUpdate ? API_ENDPOINTS.updateMdDoctor : API_ENDPOINTS.createMdDoctor,
      {
        method: "POST",
        body: requestBody,
        cache: "no-store",
      },
    );
  } catch {
    redirect(`${route}?error=connection`);
  }

  if (!response.ok) {
    redirect(`${route}?error=${response.status}`);
  }

  redirect("/admin/settings/doctor-sign?updated=1");
}

function getExistingMdDoctorSignature(value: string) {
  if (!value || value === "null") return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(value) as unknown;
  } catch {
    parsed = value;
  }

  let bytes: Uint8Array | null = null;
  let mimeType = "image/png";

  if (Array.isArray(parsed) && parsed.every(isByte)) {
    bytes = Uint8Array.from(parsed);
  } else if (
    parsed &&
    typeof parsed === "object" &&
    "data" in parsed &&
    Array.isArray(parsed.data) &&
    parsed.data.every(isByte)
  ) {
    bytes = Uint8Array.from(parsed.data);
  } else if (typeof parsed === "string") {
    const dataUrl = parsed.match(/^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i);
    if (dataUrl) {
      mimeType = dataUrl[1];
      bytes = Uint8Array.from(Buffer.from(dataUrl[2].replace(/\s/g, ""), "base64"));
    } else {
      const hex = parsed.match(/^\\x([a-f0-9]+)$/i);
      if (hex) {
        bytes = Uint8Array.from(Buffer.from(hex[1], "hex"));
      } else {
        const base64 = parsed.replace(/\s/g, "");
        if (!/^[a-z0-9+/]+={0,2}$/i.test(base64)) return null;
        bytes = Uint8Array.from(Buffer.from(base64, "base64"));
      }
    }
  }

  if (!bytes?.length) return null;
  if (mimeType === "image/png") {
    if (bytes[0] === 0xff && bytes[1] === 0xd8) mimeType = "image/jpeg";
    else if (bytes[0] === 0x47 && bytes[1] === 0x49) mimeType = "image/gif";
    else if (bytes[0] === 0x52 && bytes[1] === 0x49) mimeType = "image/webp";
  }

  const extension = mimeType.split("/")[1].replace("svg+xml", "svg");
  const blobBuffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(blobBuffer).set(bytes);
  return {
    blob: new Blob([blobBuffer], { type: mimeType }),
    fileName: `signature.${extension}`,
  };
}

function isByte(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 255;
}

export async function createMdDoctor(formData: FormData) {
  return saveMdDoctor(formData, false);
}

export async function updateMdDoctor(formData: FormData) {
  return saveMdDoctor(formData, true);
}

export async function deleteDoctor(formData: FormData) {
  await requireUserType("Administrator");
  const doctorId = String(formData.get("doctorId") ?? "").trim();

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.deleteDoctor, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload({ doctorId }, ["doctorId"]),
      cache: "no-store",
    });
  } catch {
    redirect("/admin/doctors?error=connection");
  }

  if (!response.ok) {
    redirect(`/admin/doctors?error=${response.status}`);
  }

  redirect("/admin/doctors?deleted=1");
}

export async function updatePatient(formData: FormData) {
  const currentUser = await requireUserType("Administrator");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const now = new Date().toISOString();
  const dateOfBirth = value("dateOfBirth").replace(
    /^(\d{4})-(\d{2})-(\d{2})$/,
    "$3/$2/$1",
  );
  const mobileNumberValue = value("mobileNumber");
  const doctorIdValue = value("doctorId");
  const doctorNameValue = value("doctorName");
  const adharNumberValue = value("adharNumber");

  const payload = {
    patientId: String(value("patientId")),
    firstName: value("firstName"),
    middleName: value("middleName"),
    lastName: value("lastName"),
    mobileNumber: mobileNumberValue ? Number(mobileNumberValue) : undefined,
    prefix: value("prefix"),
    mailId: value("mailId"),
    gender: value("gender"),
    dateOfBirth,
    doctorId: doctorIdValue ? String(doctorIdValue) : undefined,
    doctorName: doctorNameValue || undefined,
    year: Number(value("year")) || 0,
    month: Number(value("month")) || 0,
    days: Number(value("days")) || 0,
    adharNumber: adharNumberValue ? Number(adharNumberValue) : undefined,
    labName: value("labName"),
    labId: String(value("labId")),
    createdBy: String(value("createdBy")),
    updatedBy: String(currentUser.userId),
    createdAt: value("createdAt"),
    updatedAt: now,
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.updatePatient, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, ["patientId", "labId", "createdBy", "updatedBy"]),
      cache: "no-store",
    });
  } catch {
    redirect(`/admin/patients/edit/${payload.patientId}?error=connection`);
  }

  if (!response.ok) {
    redirect(`/admin/patients/edit/${payload.patientId}?error=${response.status}`);
  }

  redirect("/admin/patients?updated=1");
}

export async function updateUser(formData: FormData) {
  const currentUser = await requireUserType("SuperAdmin");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const now = new Date().toISOString();

  const payload = {
    userId: value("userId"),
    firstName: value("firstName"),
    lastName: value("lastName"),
    personalMobileNumber: Number(value("personalMobileNumber")),
    workMobileNumber: Number(value("workMobileNumber")),
    mailId: value("mailId"),
    address: value("address"),
    landmark: value("landmark"),
    city: value("city"),
    district: value("district"),
    state: value("state"),
    country: value("country"),
    pincode: Number(value("pincode")),
    labName: value("labName"),
    labId: Number(value("labId")),
    userTypeId: Number(value("userTypeId")),
    userName: value("userName"),
    password: value("password"),
    userTypeName: value("userTypeName"),
    updatedAt: now,
    updatedBy: currentUser.userId,
    createdAt: value("createdAt"),
    createdBy: value("createdBy") || currentUser.userId,
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.updateUser, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, ["userId", "updatedBy", "createdBy"]),
      cache: "no-store",
    });
  } catch {
    redirect(`/super-admin/users/edit/${payload.userId}?error=connection`);
  }

  if (!response.ok) {
    redirect(`/super-admin/users/edit/${payload.userId}?error=${response.status}`);
  }

  redirect("/super-admin/users?updated=1");
}

export async function updateLab(formData: FormData) {
  const currentUser = await requireUserType("SuperAdmin");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const now = new Date().toISOString();

  const payload = {
    labId: String(value("labId")),
    labName: value("labName"),
    firstName: value("firstName"),
    lastName: value("lastName"),
    personalMobileNumber: Number(value("personalMobileNumber")),
    workMobileNumber: Number(value("workMobileNumber")),
    mailId: value("mailId"),
    address: value("address"),
    landmark: value("landmark"),
    city: value("city"),
    distirct: value("distirct"),
    state: value("state"),
    country: value("country"),
    pincode: Number(value("pincode")),
    sbuscriptionStartDate: value("sbuscriptionStartDate"),
    sbuscriptionEndDate: value("sbuscriptionEndDate"),
    patientCountAlloted: Number(value("patientCountAlloted")),
    createdBy: String(value("createdBy") || currentUser.userId),
    updatedBy: String(currentUser.userId),
    createdAt: value("createdAt") || now,
    updatedAt: now,
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.updateLab, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, ["labId", "createdBy", "updatedBy"]),
      cache: "no-store",
    });
  } catch {
    redirect(`/super-admin/labs/edit/${payload.labId}?error=connection`);
  }

  if (!response.ok) {
    redirect(`/super-admin/labs/edit/${payload.labId}?error=${response.status}`);
  }

  redirect("/super-admin/labs?updated=1");
}

export async function deleteUser(formData: FormData) {
  await requireUserType("SuperAdmin");
  const userId = String(formData.get("userId") ?? "").trim();

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.deleteUser, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload({ userId }, ["userId"]),
      cache: "no-store",
    });
  } catch {
    redirect("/super-admin/users?error=connection");
  }

  if (!response.ok) {
    redirect(`/super-admin/users?error=${response.status}`);
  }

  redirect("/super-admin/users?deleted=1");
}

export async function createParameter(formData: FormData) {
  const currentUser = await requireUserType("SuperAdmin");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const now = new Date().toISOString();

  const payload = {
    parameterName: value("parameterName"),
    code: value("code"),
    value: value("value"),
    sequence: Number(value("sequence")) || 0,
    dataType: value("dataType"),
    unit: value("unit"),
    criteria: value("criteria"),
    defaultVlue: value("defaultVlue"),
    formula: value("formula"),
    upperRange: value("upperRange") ? Number(value("upperRange")) : null,
    lowerRange: value("lowerRange") ? Number(value("lowerRange")) : null,
    extrimUpperRange: value("extrimUpperRange") ? Number(value("extrimUpperRange")) : 0,
    extrimLowerRange: value("extrimLowerRange") ? Number(value("extrimLowerRange")) : 0,
    lowerAgeRange: value("lowerAgeRange") ? Number(value("lowerAgeRange")) : 0,
    upperAgeRange: value("upperAgeRange") ? Number(value("upperAgeRange")) : 0,
    method: value("method"),
    context: value("context"),
    isHideLable: false,
    isHideLableOnRemport: false,
    isLocalDictonery: false,
    isWrapper: false,
    isCalculative: false,
    isImageResize: false,
    isBold: true,
    createdBy: currentUser.userId,
    updatedBy: currentUser.userId,
    createdAt: now,
    updatedAt: now,
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.createParameter, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, ["createdBy", "updatedBy"]),
      cache: "no-store",
    });
  } catch {
    redirect("/super-admin/parameter/create?error=connection");
  }

  if (!response.ok) {
    redirect(`/super-admin/parameter/create?error=${response.status}`);
  }

  redirect("/super-admin/parameter?created=1");
}

export async function updateParameter(formData: FormData) {
  const currentUser = await requireUserType("SuperAdmin");
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  const now = new Date().toISOString();

  const payload = {
    parameterId: String(value("parameterId")),
    parameterName: value("parameterName"),
    code: value("code"),
    value: value("value"),
    sequence: Number(value("sequence")) || 0,
    dataType: value("dataType"),
    unit: value("unit"),
    criteria: value("criteria"),
    defaultVlue: value("defaultVlue"),
    formula: value("formula"),
    upperRange: value("upperRange") ? Number(value("upperRange")) : null,
    lowerRange: value("lowerRange") ? Number(value("lowerRange")) : null,
    extrimUpperRange: value("extrimUpperRange") ? Number(value("extrimUpperRange")) : 0,
    extrimLowerRange: value("extrimLowerRange") ? Number(value("extrimLowerRange")) : 0,
    lowerAgeRange: value("lowerAgeRange") ? Number(value("lowerAgeRange")) : 0,
    upperAgeRange: value("upperAgeRange") ? Number(value("upperAgeRange")) : 0,
    method: value("method"),
    context: value("context"),
    isHideLable: false,
    isHideLableOnRemport: false,
    isLocalDictonery: false,
    isWrapper: false,
    isCalculative: false,
    isImageResize: false,
    isBold: true,
    createdBy: String(value("createdBy") || currentUser.userId),
    updatedBy: String(currentUser.userId),
    createdAt: value("createdAt") || now,
    updatedAt: now,
  };

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.updateParameter, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, ["parameterId", "createdBy", "updatedBy"]),
      cache: "no-store",
    });
  } catch {
    redirect(`/super-admin/parameter/edit/${payload.parameterId}?error=connection`);
  }

  if (!response.ok) {
    redirect(`/super-admin/parameter/edit/${payload.parameterId}?error=${response.status}`);
  }

  redirect("/super-admin/parameter?updated=1");
}

export async function deleteLab(formData: FormData) {
  await requireUserType("SuperAdmin");
  const labId = String(formData.get("labId") ?? "").trim();

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.deleteLab, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload({ labId }, ["labId"]),
      cache: "no-store",
    });
  } catch {
    redirect("/super-admin/labs?error=connection");
  }

  if (!response.ok) {
    redirect(`/super-admin/labs?error=${response.status}`);
  }

  redirect("/super-admin/labs?deleted=1");
}

export async function deleteParameter(formData: FormData) {
  await requireUserType("SuperAdmin");
  const parameterId = String(formData.get("parameterId") ?? "").trim();

  let response: Response;

  try {
    response = await fetch(API_ENDPOINTS.deleteParameter, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload({ parameterId }, ["parameterId"]),
      cache: "no-store",
    });
  } catch {
    redirect("/super-admin/parameter?error=connection");
  }

  if (!response.ok) {
    redirect(`/super-admin/parameter?error=${response.status}`);
  }

  redirect("/super-admin/parameter?deleted=1");
}

type RegisterReportInput = {
  patientId: string;
  testList: Array<Record<string, unknown>>;
};

export type RegisterReportResponse = {
  data?: {
    reportId?: number | string;
    pendingTest?: Record<string, Array<{
      parameterName: string;
      value: string;
      sequence: number;
      dataType: string;
      unit: string;
      formula: string;
      upperRange: number | null;
      lowerRange: number | null;
      isBold: boolean;
    }>>;
  };
};

export async function registerReport({ patientId, testList }: RegisterReportInput) {
  const currentUser = await requireUserType("Administrator");

  try {
    const response = await fetch(API_ENDPOINTS.registerReport, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(
        { patientId, labId: currentUser.labId, userId: currentUser.userId, testList },
        ["patientId", "labId", "userId", "testId", "serviceId", "serviceGroupId", "createdBy", "updatedBy"],
      ),
      cache: "no-store",
    });

    if (!response.ok) {
      return { ok: false as const, error: `The report service returned ${response.status}.` };
    }

    return { ok: true as const, payload: await parseApiResponse<RegisterReportResponse>(response) };
  } catch {
    return { ok: false as const, error: "Unable to connect to the report service." };
  }
}

export async function addReport({ patientId, testList }: RegisterReportInput) {
  const currentUser = await requireUserType("Administrator");

  try {
    const response = await fetch(API_ENDPOINTS.addReport, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(
        { patientId, labId: currentUser.labId, userId: currentUser.userId, testList },
        ["patientId", "labId", "userId", "testId", "serviceId", "serviceGroupId", "createdBy", "updatedBy"],
      ),
      cache: "no-store",
    });

    if (!response.ok) {
      return { ok: false as const, error: `The report service returned ${response.status}.` };
    }

    return { ok: true as const, payload: await parseApiResponse<RegisterReportResponse>(response) };
  } catch {
    return { ok: false as const, error: "Unable to connect to the report service." };
  }
}

export async function getExistingBillingForPatient({
  patientId,
  labId,
}: {
  patientId: string;
  labId: number | string;
}) {
  try {
    const response = await fetch(`${API_BASE_URL}/billing/get/labId/${labId}/patientId/${patientId}`, {
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const payload = await parseApiResponse<Record<string, unknown> | Array<Record<string, unknown>>>(response);
    if (!payload || (typeof payload !== "object" && !Array.isArray(payload))) {
      return null;
    }

    const findBillingRecord = (value: unknown, preferredPatientId?: string): Record<string, unknown> | null => {
      if (!value || typeof value !== "object") {
        return null;
      }

      if (Array.isArray(value)) {
        const matches = value
          .map((item) => findBillingRecord(item, preferredPatientId))
          .filter((item): item is Record<string, unknown> => Boolean(item));
        return matches.find((item) => String((item.patientId ?? "")).trim() === String(preferredPatientId ?? "").trim()) ?? matches[0] ?? null;
      }

      const currentValue = value as Record<string, unknown>;
      const hasBillId = Boolean(
        currentValue.billId !== undefined &&
        currentValue.billId !== null &&
        String(currentValue.billId).trim() !== "",
      );
      const matchesPatient = preferredPatientId !== undefined && preferredPatientId !== null && preferredPatientId !== ""
        ? String(currentValue.patientId ?? "").trim() === String(preferredPatientId).trim()
        : false;

      if (hasBillId && (preferredPatientId === undefined || preferredPatientId === null || preferredPatientId === "" || matchesPatient)) {
        return currentValue;
      }

      if (matchesPatient && !hasBillId) {
        return currentValue;
      }

      for (const nested of Object.values(currentValue)) {
        const match = findBillingRecord(nested, preferredPatientId);
        if (match) return match;
      }

      return null;
    };

    const data = findBillingRecord(payload, patientId);
    if (!data) {
      return null;
    }

    return data as {
      billId?: number | string;
      patientId?: number | string;
      doctorName?: string;
      doctorId?: number | string;
      labId?: number | string;
      testList?: Record<string, number | string> | Array<{ testName?: string; testCharges?: number | string }>;
      totalAmount?: number | string;
      paymentReceived?: number | string;
      paymentDue?: number | string;
      discount?: number | string;
      collectedByDoctor?: number | string;
      createdBy?: number | string;
      updatedBy?: number | string;
      createdAt?: string;
      updatedAt?: string;
    };
  } catch {
    return null;
  }
}

export async function updateBillingRecord({
  patientId,
  testList,
  discount,
  paymentReceived,
  collectedByDoctor,
}: {
  patientId: string;
  testList: Array<{ testName: string; testCharges: number | string }>;
  discount: number | string;
  paymentReceived: number | string;
  collectedByDoctor: number | string;
}) {
  const currentUser = await requireUserType("Administrator");
  const existingBilling = await getExistingBillingForPatient({ patientId, labId: currentUser.labId });
  if (!existingBilling?.billId) {
    return { ok: false as const, error: "No bill was found for this patient." };
  }

  const safeNumber = (value: number | string) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  };
  const numericDiscount = safeNumber(discount);
  const numericPaymentReceived = safeNumber(paymentReceived);
  const numericCollectedByDoctor = safeNumber(collectedByDoctor);
  const numericTotalAmount = testList.reduce((sum, test) => sum + safeNumber(test.testCharges), 0);
  const paymentDue = Math.max(numericTotalAmount - numericDiscount - numericPaymentReceived - numericCollectedByDoctor, 0);
  const now = new Date().toISOString().slice(0, 19).replace("T", " ");
  const testMap: Record<string, number> = {};
  testList.forEach((test) => {
    const name = test.testName.trim();
    if (name) testMap[name] = safeNumber(test.testCharges);
  });
  const payload = {
    billId: existingBilling.billId,
    patientId,
    doctorName: existingBilling.doctorName ?? "",
    doctorId: existingBilling.doctorId ?? "",
    labId: existingBilling.labId ?? currentUser.labId,
    testList: testMap,
    totalAmount: numericTotalAmount,
    paymentReceived: numericPaymentReceived,
    paymentDue,
    discount: numericDiscount,
    collectedByDoctor: numericCollectedByDoctor,
    createdBy: existingBilling.createdBy ?? currentUser.userId,
    updatedBy: currentUser.userId,
    createdAt: existingBilling.createdAt ?? now,
    updatedAt: now,
  };

  try {
    const response = await fetch(API_ENDPOINTS.billingUpdate, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, ["billId", "patientId", "doctorId", "labId", "createdBy", "updatedBy"]),
      cache: "no-store",
    });
    if (!response.ok) return { ok: false as const, error: `Billing save failed (${response.status}).` };
    return { ok: true as const };
  } catch {
    return { ok: false as const, error: "Unable to save billing details." };
  }
}

export async function registerReportWithBilling({
  patientId,
  existingBillId,
  testList,
  paymentMode = "Cash",
  totalAmount,
  discount = "0",
  paymentReceived = "0",
  collectedByDoctor = "0",
  paymentDue,
}: {
  patientId: string;
  existingBillId?: number | string;
  testList: Array<Record<string, unknown>>;
  paymentMode?: string;
  totalAmount: number | string;
  discount?: number | string;
  paymentReceived?: number | string;
  collectedByDoctor?: number | string;
  paymentDue?: number | string;
}) {
  const currentUser = await requireUserType("Administrator");

  if (Array.isArray(testList) && testList.length > 0) {
    try {
      const reportStatusResponse = await fetch(
        getPendingReportsByPatientId(patientId, currentUser.labId),
        { cache: "no-store" },
      );

      let hasExistingReport = false;

      if (reportStatusResponse.ok) {
        const reportStatusPayload = await parseApiResponse<{ statusCode?: number; data?: Record<string, unknown> }>(reportStatusResponse);
        hasExistingReport = Boolean(reportStatusPayload.data && reportStatusPayload.statusCode !== 0);
      }

      const reportResult = hasExistingReport
        ? await addReport({ patientId, testList })
        : await registerReport({ patientId, testList });

      if (!reportResult.ok) {
        return reportResult;
      }
    } catch {
      return { ok: false as const, error: "Unable to update the report before billing." };
    }
  }

  let patientDetails: { doctorName?: string; doctorId?: number | string; labId?: number | string } | null = null;

  try {
    const patientResponse = await fetch(API_ENDPOINTS.getPatient, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload({ patientId }, ["patientId"]),
      cache: "no-store",
    });

    if (patientResponse.ok) {
      const patientPayload = await parseApiResponse<{ data?: { doctorName?: string; doctorId?: number | string; labId?: number | string } }>(patientResponse);
      patientDetails = (patientPayload as { data?: { doctorName?: string; doctorId?: number | string; labId?: number | string } }).data ?? null;
    }
  } catch {
    patientDetails = null;
  }

  const labId = patientDetails?.labId ?? currentUser.labId;
  const existingBilling = await getExistingBillingForPatient({ patientId, labId });

  const numericTotalAmount = Number(totalAmount ?? 0) || 0;
  const numericDiscount = Number(discount ?? 0) || 0;
  const numericPaymentReceived = Number(paymentReceived ?? 0) || 0;
  const numericCollectedByDoctor = Number(collectedByDoctor ?? 0) || 0;
  const computedDue = typeof paymentDue === "number" || typeof paymentDue === "string"
    ? Number(paymentDue ?? 0)
    : Math.max((numericTotalAmount - numericDiscount) - (numericPaymentReceived + numericCollectedByDoctor), 0);

  const existingEntries = Array.isArray(existingBilling?.testList)
    ? existingBilling.testList.map((item) => ({
        name: String((item as { testName?: string }).testName ?? "").trim(),
        amount: Number((item as { testCharges?: number | string }).testCharges ?? 0) || 0,
      }))
    : Object.entries(existingBilling?.testList ?? {}).map(([name, amount]) => ({
        name: String(name ?? "").trim(),
        amount: Number(amount ?? 0) || 0,
      }));

  const existingTestMap = Object.fromEntries(
    existingEntries.filter(({ name }) => name).map(({ name, amount }) => [name, amount]),
  );

  const testMap = Object.fromEntries(
    testList.map((test) => {
      const name = String(test.testName ?? "").trim();
      const amount = Number(test.testCharges ?? 0) || 0;
      return [name, amount];
    }).filter(([name]) => name),
  );

  const mergedTestMap = { ...existingTestMap, ...testMap };

  const resolvedBillId = existingBillId ?? existingBilling?.billId;
  const hasExistingBill =
    resolvedBillId !== undefined &&
    resolvedBillId !== null &&
    String(resolvedBillId).trim() !== "";

  const now = new Date();
  const createdAt = now.toISOString().slice(0, 19).replace("T", " ");
  const billId = hasExistingBill
    ? resolvedBillId
    : Number(
      `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`,
    );

  const payload = {
    billId,
    patientId,
    doctorName: patientDetails?.doctorName ?? existingBilling?.doctorName ?? "",
    doctorId: patientDetails?.doctorId ?? existingBilling?.doctorId ?? "",
    labId,
    testList: mergedTestMap,
    totalAmount: numericTotalAmount,
    paymentReceived: numericPaymentReceived,
    paymentDue: computedDue,
    discount: numericDiscount,
    collectedByDoctor: numericCollectedByDoctor,
    createdBy: existingBilling?.createdBy ?? currentUser.userId,
    updatedBy: currentUser.userId,
    createdAt: existingBilling?.createdAt ?? createdAt,
    updatedAt: createdAt,
  };

  const endpoint = hasExistingBill ? API_ENDPOINTS.billingUpdate : API_ENDPOINTS.billingCreate;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(payload, [
        "billId",
        "patientId",
        "doctorId",
        "labId",
        "createdBy",
        "updatedBy",
      ]),
      cache: "no-store",
    });

    if (!response.ok) {
      return { ok: false as const, error: `Billing save failed (${response.status}).` };
    }

    return { ok: true as const, payload: await parseApiResponse<unknown>(response) };
  } catch {
    return { ok: false as const, error: "Unable to save billing details." };
  }
}

export type SaveReportPayload = {
  reportId: string;
  patientId: string;
  labId: string;
  pendingTest: Record<string, unknown[]>;
  completedTest: Record<string, unknown[]>;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  status: Record<string, { isSaved: boolean; isApproved: boolean; isPrinted: boolean; isImageUploadEnable?: boolean }>;
};

export async function saveReport(payload: SaveReportPayload) {
  await requireUserType("Administrator");

  const body = stringifyApiPayload(payload, [
    "reportId", "patientId", "labId", "createdBy", "updatedBy",
  ]);

  // console.log("[saveReport] request body:", body);

  try {
    const response = await fetch(API_ENDPOINTS.saveReport, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      cache: "no-store",
    });

    if (!response.ok) {
      return { ok: false as const, error: `Save failed (${response.status}). Please try again.` };
    }

    // const data = await response.json()
    // console.log("[response]-----", data)

    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: `Network error: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export type ReportListFilters = {
  fromDate?: string;
  toDate?: string;
  firstName?: string;
  lastName?: string;
  regNo?: string;
  doctor?: string;
  doctorId?: string;
};

export type ReportListItem = {
  reportId?: number | string;
  patientId?: number | string;
  prefix?: string | null;
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  patientCreatedAt?: string | null;
  doctorId?: number | string | null;
  doctorName?: string | null;
  labId?: number | string;
  pendingTest?: Record<string, unknown> | null;
  completedTest?: Record<string, unknown> | null;
  status?: Record<string, {
    isSaved?: boolean;
    isApproved?: boolean;
    isPrinted?: boolean;
  }> | null;
};

export type PatientListFilters = {
  fromDate?: string;
  toDate?: string;
  firstName?: string;
  lastName?: string;
  patientId?: string;
  doctorName?: string;
  doctorId?: string;
};

export type Patient = {
  patientId?: number | string;
  prefix?: string | null;
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  doctorId?: number | string | null;
  doctorName?: string | null;
  labId?: number | string;
};

export type ReportDoctorOption = {
  doctorId: number | string;
  doctorName?: string;
  doctorMailId?: string;
  doctorMobileNumber?: number | string;
  labName?: string;
  labId?: number | string;
};

function reportFilterValue(value: string | undefined) {
  const normalizedValue = value?.trim();
  return normalizedValue || null;
}

function reportDate(date?: string) {
  return date && /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? date
    : new Date().toISOString().slice(0, 10);
}

export async function getReportDoctors() {
  const currentUser = await requireUserType("Administrator");

  try {
    const response = await fetch(getDoctorListByLabId(currentUser.labId), {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      return { ok: false as const, doctors: [] as ReportDoctorOption[] };
    }

    const payload = await parseApiResponse<ReportDoctorOption[] | { data?: ReportDoctorOption[] }>(response);
    return {
      ok: true as const,
      doctors: Array.isArray(payload) ? payload : payload.data ?? [],
    };
  } catch {
    return { ok: false as const, doctors: [] as ReportDoctorOption[] };
  }
}

function patientFilterValue(value: string | undefined) {
  const normalizedValue = value?.trim();
  return normalizedValue || null;
}

export async function getPatientList(filters: PatientListFilters = {}) {
  const currentUser = await requireUserType("Administrator");

  const body = {
    fromDate: reportDate(filters.fromDate),
    toDate: reportDate(filters.toDate),
    labId: currentUser.labId,
    firstName: patientFilterValue(filters.firstName),
    lastName: patientFilterValue(filters.lastName),
    patientId: patientFilterValue(filters.patientId) && /^\d+$/.test(filters.patientId!) ? filters.patientId : null,
    doctorName: patientFilterValue(filters.doctorName),
    doctorId: patientFilterValue(filters.doctorId) && /^\d+$/.test(filters.doctorId!) ? filters.doctorId : null,
  };

  try {
    const response = await fetch(API_ENDPOINTS.patientListFilter, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
      body: stringifyApiPayload(body, ["labId", "patientId", "doctorId"]),
    });

    if (!response.ok) {
      return { ok: false as const, patients: [] as Patient[] };
    }

    const payload = await parseApiResponse<{ data?: Patient[] }>(response);
    return { ok: true as const, patients: payload.data ?? [] };
  } catch {
    return { ok: false as const, patients: [] as Patient[] };
  }
}

export async function getReportList(filters: ReportListFilters = {}) {
  const currentUser = await requireUserType("Administrator");
  const regNo = reportFilterValue(filters.regNo);
  const doctorId = reportFilterValue(filters.doctorId);

  const body = {
    fromDate: reportDate(filters.fromDate),
    toDate: reportDate(filters.toDate),
    labId: currentUser.labId,
    firstName: reportFilterValue(filters.firstName),
    lastName: reportFilterValue(filters.lastName),
    // Keep registration numbers as strings until stringifyApiPayload writes the
    // raw JSON integer. Converting long IDs to Number can change their value.
    patientId: regNo && /^\d+$/.test(regNo) ? regNo : null,
    doctorName: reportFilterValue(filters.doctor),
    doctorId: doctorId && /^\d+$/.test(doctorId) ? doctorId : null,
  };

  try {
    const response = await fetch(API_ENDPOINTS.reportListFilter, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
      body: stringifyApiPayload(body, ["labId", "patientId", "doctorId"]),
    });

    if (!response.ok) {
      return { ok: false as const, reports: [] as ReportListItem[] };
    }

    const payload = await parseApiResponse<{ data?: ReportListItem[] }>(response);
    return { ok: true as const, reports: payload.data ?? [] };
  } catch {
    return { ok: false as const, reports: [] as ReportListItem[] };
  }
}

function buildReportExportQuery(filters: ReportListFilters = {}, labId: number | string) {
  const regNo = reportFilterValue(filters.regNo);
  const doctorId = reportFilterValue(filters.doctorId);
  const params = new URLSearchParams({
    fromDate: reportDate(filters.fromDate),
    toDate: reportDate(filters.toDate),
    labId: String(labId),
    firstName: reportFilterValue(filters.firstName) ?? "",
    lastName: reportFilterValue(filters.lastName) ?? "",
    patientId: regNo ?? "",
    doctorName: reportFilterValue(filters.doctor) ?? "",
    doctorId: doctorId ?? "",
  });

  return params.toString();
}

export async function generateReportExportFile(
  kind: "pdf" | "xls",
  filters: ReportListFilters = {},
): Promise<{ ok: true; mimeType: string; data: number[]; filename: string } | { ok: false; error: string }> {
  const currentUser = await requireUserType("Administrator");
  const query = buildReportExportQuery(filters, currentUser.labId);
  const endpoint = kind === "pdf"
    ? `${API_BASE_URL}/report/generate/pdf?${query}`
    : `${API_BASE_URL}/report/generate?${query}`;

  try {
    const response = await fetch(endpoint, {
      method: "GET",
      cache: "no-store",
      headers: {
        Accept: kind === "pdf" ? "application/pdf" : "application/vnd.ms-excel, application/octet-stream",
      },
    });

    if (!response.ok) {
      return { ok: false, error: `The report service returned ${response.status}.` };
    }

    const mimeType = response.headers.get("content-type") || (kind === "pdf" ? "application/pdf" : "application/vnd.ms-excel");
    const bytes = new Uint8Array(await response.arrayBuffer());

    return {
      ok: true,
      mimeType,
      data: Array.from(bytes),
      filename: kind === "pdf" ? "report.pdf" : "report.xls",
    };
  } catch {
    return { ok: false, error: "Unable to connect to the report service." };
  }
}

// ---------------------------------------------------------------------------
// Report view — fetch all data needed to render a shareable report page
// ---------------------------------------------------------------------------

export type ReportViewData = {
  reportId: string;
  patientId: string;
  labId: string;
  labName: string;
  patientName: string;
  gender: string;
  age: string;
  doctorName: string;
  patientCreatedAt: string;
  reportCreatedAt: string;
  reportTopSpace: number;
  reportBottomSpace: number;
  createdBy: string;
  updatedBy: string;
  status: Record<string, { isSaved: boolean; isApproved: boolean; isPrinted: boolean; isImageUploadEnable: boolean }>;
  ocrKeysByTest: Record<string, string[]>;
  ocrColumnCount: number;
  ocrTestKeyMapping: Record<string, Record<string, string>>;
  pendingTests: Record<string, Array<{
    parameterName: string;
    value: string | null;
    sequence: number;
    dataType: string;
    unit: string | null;
    formula: string | null;
    upperRange: number | null;
    lowerRange: number | null;
    isBold: boolean | null;
    isNameBold: boolean | null;
    isDescriptionParameter: boolean | null;
    isValueRequired: boolean | null;
    isValueDiscription: boolean | null;
    parameterRange: string | null;
  }>>;
  completedTests: Record<string, Array<{
    parameterName: string;
    value: string | null;
    sequence: number;
    dataType: string;
    unit: string | null;
    formula: string | null;
    upperRange: number | null;
    lowerRange: number | null;
    isBold: boolean | null;
    isNameBold: boolean | null;
    isDescriptionParameter: boolean | null;
    isValueRequired: boolean | null;
    isValueDiscription: boolean | null;
    parameterRange: string | null;
  }>>;
};

export async function getReportViewData(
  patientId: string,
  labId: string,
): Promise<{ ok: true; data: ReportViewData } | { ok: false; error: string }> {
  try {
    type PatientApiData = {
      prefix?: string; firstName?: string; middleName?: string; lastName?: string;
      gender?: string; year?: number | string; month?: number | string;
      days?: number | string; doctorName?: string; createdAt?: string;
    };
    type ReportApiData = {
      reportId?: string; patientId?: string; labId?: string;
      pendingTest?: ReportViewData["pendingTests"];
      completedTest?: Record<string, unknown[]>;
      createdBy?: string; updatedBy?: string;
      status?: Record<string, { isSaved?: boolean; isApproved?: boolean; isPrinted?: boolean; isImageUploadEnable?: boolean }>;
      createdAt?: string;
    };

    const [patientRes, reportRes, configRes] = await Promise.all([
      fetch(API_ENDPOINTS.getPatient, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: stringifyApiPayload({ patientId }, ["patientId"]),
        cache: "no-store",
      }),
      fetch(getPendingReportsByPatientId(patientId, labId), { cache: "no-store" }),
      fetch(getConfigByLabId(labId), { cache: "no-store" }),
    ]);

    const [patientPayload, reportPayload, configPayload] = await Promise.all([
      parseApiResponse<{ data?: PatientApiData } | PatientApiData>(patientRes),
      parseApiResponse<{ data?: ReportApiData }>(reportRes),
      parseApiResponse<unknown>(configRes),
    ]);

    const p = "firstName" in patientPayload
      ? patientPayload as PatientApiData
      : (patientPayload as { data?: PatientApiData }).data ?? {};

    const r = reportPayload.data ?? {};

    const nameParts = [p.prefix, p.firstName, p.middleName, p.lastName].filter(Boolean) as string[];
    const ageParts: string[] = [];
    if (p.year) ageParts.push(`${p.year}Y`);
    if (p.month) ageParts.push(`${p.month}M`);
    if (p.days) ageParts.push(`${p.days}D`);

    // Retrieve lab name from the current session user
    const sessionUser = await requireUserType("Administrator").catch(() => null);
    const configData = (configPayload as { data?: { reportTopSpace?: number; reportBottomSpace?: number } }).data;

    return {
      ok: true,
      data: {
        reportId: r.reportId ?? "",
        patientId: r.patientId ?? patientId,
        labId: r.labId ?? labId,
        labName: sessionUser?.labName ?? "",
        patientName: nameParts.join(" "),
        gender: p.gender ?? "",
        age: ageParts.join(" "),
        doctorName: p.doctorName ?? "",
        patientCreatedAt: p.createdAt ?? "",
        reportCreatedAt: r.createdAt ?? "",
        reportTopSpace: configData?.reportTopSpace ?? 0,
        reportBottomSpace: configData?.reportBottomSpace ?? 0,
        createdBy: r.createdBy ?? "",
        updatedBy: r.updatedBy ?? "",
        status: Object.fromEntries(
          Object.entries(r.status ?? {}).map(([key, status]) => [key, {
            isSaved: status.isSaved ?? false,
            isApproved: status.isApproved ?? false,
            isPrinted: status.isPrinted ?? false,
            isImageUploadEnable: status.isImageUploadEnable ?? false,
          }]),
        ),
        ocrKeysByTest: getOcrTestKeysFromConfig(configPayload),
        ocrColumnCount: getOcrColumnCountFromConfig(configPayload),
        ocrTestKeyMapping: getOcrTestKeyMappingFromConfig(configPayload),
        pendingTests: (r.pendingTest ?? {}) as ReportViewData["pendingTests"],
        completedTests: (r.completedTest ?? {}) as ReportViewData["completedTests"],
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to load report" };
  }
}

// ---------------------------------------------------------------------------
// Client-friendly updatePatient — returns ok/error instead of redirecting
// ---------------------------------------------------------------------------
export async function updatePatientClient(payload: {
  patientId: string;
  firstName: string;
  middleName: string;
  lastName: string;
  mobileNumber: string;
  prefix: string;
  mailId: string;
  gender: string;
  dateOfBirth: string;
  doctorId: string;
  doctorName: string;
  year: number;
  month: number;
  days: number;
  adharNumber: string;
  labName: string;
  labId: string;
  createdBy: string;
  createdAt: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const currentUser = await requireUserType("Administrator");
  const now = new Date().toISOString();

  const dateOfBirth = payload.dateOfBirth.replace(
    /^(\d{4})-(\d{2})-(\d{2})$/,
    "$3/$2/$1",
  );

  const body = {
    patientId: payload.patientId,
    firstName: payload.firstName,
    middleName: payload.middleName,
    lastName: payload.lastName,
    mobileNumber: payload.mobileNumber ? Number(payload.mobileNumber) : undefined,
    prefix: payload.prefix,
    mailId: payload.mailId,
    gender: payload.gender,
    dateOfBirth,
    doctorId: payload.doctorId || undefined,
    doctorName: payload.doctorName || undefined,
    year: payload.year || 0,
    month: payload.month || 0,
    days: payload.days || 0,
    adharNumber: payload.adharNumber ? Number(payload.adharNumber) : undefined,
    labName: payload.labName,
    labId: payload.labId,
    createdBy: payload.createdBy,
    updatedBy: String(currentUser.userId),
    createdAt: payload.createdAt,
    updatedAt: now,
  };

  try {
    const response = await fetch(API_ENDPOINTS.updatePatient, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: stringifyApiPayload(body, ["patientId", "labId", "createdBy", "updatedBy"]),
      cache: "no-store",
    });

    if (!response.ok) {
      return { ok: false, error: `Update failed (${response.status}).` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Network error." };
  }
}
