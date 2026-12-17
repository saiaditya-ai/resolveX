import axios from "axios";

const http = axios.create({
  baseURL: "/api",
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

export function getErrorMessage(error) {
  return error.response?.data?.error?.message || "Something went wrong. Please try again.";
}

export default http;
